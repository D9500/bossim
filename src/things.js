// What else is on the screen, so that everybody can be told apart:
//   still     what does not move is learned as the background, and is no thing
//   player    a thing with a name under its feet
//   monster   a thing in which a regular monster of the map is found by its picture
//   unknown   anything else that moves: numbers, effects, pets
// None of this raises an alert or holds one back: the boss is found on its own
// (see boss.js). It is shown on the page, it tells whether the pictures fit
// this screen, and it says where to look closely. No DOM.
import { dilate, findBlobs, findSprite, shrink, toGray } from "./vision.js";
import { kindsOf } from "./boss.js";
import { TagWatch, nameTags } from "./players.js";

const clock = globalThis.performance ?? Date;
const SMALL = 460; // the copy on which movement is seen is at most this many pixels wide: faster, less noise
const DIFFERENT = 28; // how much brighter or darker than the background a thing is
const LIT = 40; // a screen is never all darker than this, except between two places
const DARK_MS = 4000; // a screen that stays this dark for longer is a dark place, not the way to one
const MOB = { need: 0.5 };
const FOLLOW_MS = 8, ASK_MS = 6; // how long one check may spend on the monsters it knows, and on new things
const FOLLOW = 32; // pixels a monster may have moved since the check before
const HIDDEN = 1200; // a monster that is not found stays for this long: something may be in front of it
const ASK_AGAIN = 2500; // a still thing that had no monster in it is asked about again after this long
const CROWD_MS = 800; // a thing with a known monster in it may hold one more: looked into this often, not on every check

export const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * What moves in `frame`: { state, things, f, moves, beside }, in its pixels. `state`:
 * "new" (first look), "moved" (the camera moved, or another place), "dark"
 * (the screen went black, as it does on the way to another map or channel) or
 * "still". `memory.busy`: the crowds, things close to each other taken as
 * one, the biggest first. `f`: how coarsely it was looked at. `moves(x, y)`:
 * whether something moves there; `beside`: there or right next to it. These two
 * only with "still".
 */
export function watchMotion(frame, memory, now) {
  const full = (frame.gray ??= toGray(frame));
  const f = Math.max(1, Math.ceil(Math.max(full.w, full.h) / SMALL));
  const g = shrink(full, f), n = g.data.length;
  memory.busy = [];
  let lit = 0;
  for (let i = 0; i < n; i++) if (g.data[i] > LIT) lit++;
  lit /= n;
  const dark = memory.lit >= 0.08 && lit < memory.lit * 0.3;
  if (!dark) memory.darkSince = null;
  else if (now - (memory.darkSince ??= now) < DARK_MS) return { state: "dark", things: [], f }; // the background is kept: it may come back
  if (dark || memory.still?.length !== n) {
    Object.assign(memory, { still: Float32Array.from(g.data), lit, darkSince: null });
    return { state: "new", things: [], f };
  }
  memory.lit += (lit - memory.lit) * 0.05;
  const still = memory.still, mask = new Uint8Array(n);
  let moving = 0;
  for (let i = 0; i < n; i++) if (Math.abs(g.data[i] - still[i]) > DIFFERENT) { mask[i] = 1; moving++; }
  const moved = moving > n * 0.4;
  for (let i = 0; i < n; i++) still[i] += (g.data[i] - still[i]) * (moved ? 0.5 : mask[i] ? 0.003 : 0.05); // the background follows slow changes; things in front of it barely affect it
  if (moved) return { state: "moved", things: [], f };
  const near = dilate(mask, g.w, g.h), big = (b) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f });
  memory.busy = findBlobs(dilate(dilate(near, g.w, g.h), g.w, g.h), g.w, g.h, 20).map(big).sort((a, b) => b.w * b.h - a.w * a.h);
  const at = (x, y) => Math.min(g.h - 1, Math.floor(y / f)) * g.w + Math.min(g.w - 1, Math.floor(x / f));
  return { state: "still", f, things: findBlobs(near, g.w, g.h, Math.max(6, n * 0.0004)).map(big), moves: (x, y) => mask[at(x, y)], beside: (x, y) => near[at(x, y)] };
}

/** The things inside the marked area, each cut off at its edge. */
export function within(things, area) {
  const out = [];
  for (const b of things) {
    const x = Math.max(b.x, area.x), y = Math.max(b.y, area.y), w = Math.min(b.x + b.w, area.x + area.w) - x, h = Math.min(b.y + b.h, area.y + area.h) - y;
    if (w > 6 && h > 6) out.push({ x, y, w, h });
  }
  return out;
}

/**
 * The players: where each one's name is written in the marked area `img`
 * (which sits at `at` in the frame), with the `things` that belong to it; a
 * monster that is followed by its picture stays a monster, whatever
 * letters are under it. `unit`: how many pixels one of the game's takes.
 */
export function findPlayers(img, at, things, motion, unit, memory, now) {
  const tags = (memory.tags ??= new TagWatch());
  // A tag is told by its dark box too, under somebody who stands still or while the screen moves.
  const boxed = nameTags(img, { x: 0, y: 0, w: img.width, h: img.height }, unit);
  if (motion.state !== "still") return boxed.map((tag) => ({ ...tag, things: [standing(tag, at, unit)] }));
  // A name hangs a few pixels under the feet and, on a dark map, only its letters stand out, so it is often a thing of its own: look below too.
  const room = things.map((b) => {
    const side = 6 * unit;
    return { x: b.x - at.x - side, y: b.y - at.y, w: b.w + 2 * side, h: b.h + Math.max(24 * unit, b.h * 0.35) };
  });
  /** How much of the place above a line of letters something stands in. */
  const body = (line) => {
    const mid = line.x + line.w / 2, top = line.y - 45 * unit, end = line.y - 3 * unit;
    if (end < 12 * unit) return null; // the feet are at the top edge of the marked area
    let all = 0, hits = 0;
    for (let y = Math.max(0, top); y < end; y += motion.f) for (let x = Math.max(0, mid - 22 * unit); x < Math.min(img.width, mid + 22 * unit); x += motion.f) { all += 1; hits += motion.moves(x + at.x, y + at.y); }
    return all ? hits / all : null;
  };
  const found = things.length ? tags.find(img, room, unit, now, body) : [];
  tags.learn(img, (x, y) => !motion.beside(x + at.x, y + at.y)); // the letters of the still background, where nothing is in front of it
  const isMob = (b) => memory.mobs.some((m) => m.time === now && b.w <= m.w * 1.35 && b.h <= m.h * 1.35
    && Math.min(m.x + m.w, b.x + b.w) - Math.max(m.x, b.x) >= b.w * 0.6 && Math.min(m.y + m.h, b.y + b.h) - Math.max(m.y, b.y) >= b.h * 0.6);
  // The names found by their box come first; a line under something that moves is somebody else only away from them
  // (it may be a guild's line, or a part of a name that the box test did not take).
  const players = boxed.map((tag) => {
    const mid = at.x + tag.x + tag.w / 2, feet = at.y + tag.y;
    // Whatever moves and reaches down to the name from above it: the name may move with it as one thing.
    const body = things.filter((b) => b.x <= mid && b.x + b.w >= mid && b.y <= feet - 4 * unit && b.y + b.h >= feet - 30 * unit && !isMob(b));
    return { ...tag, things: body.length ? body : [standing(tag, at, unit)] };
  });
  // Its guild under it, or a hat or a shirt with white stripes up to a body above it.
  const near = (a, b) => Math.min(a.x + a.w, b.x + b.w) > Math.max(a.x, b.x) - 8 * unit && b.y - a.y >= -72 * unit && b.y - a.y <= 26 * unit;
  for (const tag of found) {
    const body = tag.boxes.map((i) => things[i]).filter((b) => !isMob(b));
    const one = players.find((p, i) => i < boxed.length && near(p, tag));
    if (one) { for (const b of body) if (!one.things.includes(b)) one.things = [...one.things.filter((t) => things.includes(t)), b]; continue; }
    if (body.length) players.push({ ...tag, things: body });
  }
  return players;
}

/** Where somebody whose name is at `tag` stands, when nothing there moves: about the size of a character, on the name. */
const standing = (tag, at, unit) => ({ x: Math.round(at.x + tag.x + tag.w / 2 - 18 * unit), y: Math.round(at.y + tag.y - 62 * unit), w: Math.round(36 * unit), h: Math.round(60 * unit) });

/** Two frames around the same monster: their middles are less than half a monster apart. */
const sameOne = (a, b) => Math.abs(a.x + a.w / 2 - b.x - b.w / 2) < Math.min(a.w, b.w) * 0.5 && Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < Math.min(a.h, b.h) * 0.5;

/**
 * Follows the regular monsters that were found before (memory.mobs): each is
 * looked for around where it stood. The picture that fitted last is tried
 * first, then the one that came after it the last time (an animation goes
 * round), then the others. The monsters a check did not get to stay as they
 * are, and go first in the next one.
 */
export function followMobs(frame, world, memory, now) {
  const kinds = kindsOf(world), list = memory.mobs, kept = [];
  const after = (memory.after ??= {}); // "kind:picture" -> the picture that fitted next
  const until = clock.now() + FOLLOW_MS;
  let done = 0;
  for (; done < list.length; done++) {
    if (done >= 2 && clock.now() > until) break;
    const m = list[done], kind = kinds.find((k) => k.id === m.kind);
    if (!kind) continue;
    const middle = m.x + m.w / 2, feet = m.y + m.h, next = `${m.kind}:${m.which}`; // the feet stay put while the picture changes size
    let got = null;
    for (const which of new Set([m.which, after[next] ?? m.which, ...kind.sprites.keys()])) {
      const sprite = kind.sprites[which];
      if (!sprite) continue;
      const x = middle - sprite.w / 2, y = feet - sprite.h;
      // Of two that stand close, the one nobody follows yet.
      const hit = findSprite(frame, sprite, { area: { x0: x - FOLLOW, y0: y - FOLLOW, x1: x + FOLLOW, y1: y + FOLLOW }, ...MOB, max: 2, places: 3 }).find((one) => !kept.some((o) => sameOne(o, one)));
      if (hit) { got = { hit, which }; break; }
    }
    if (got) {
      if (got.which !== m.which) after[next] = got.which;
      kept.push({ kind: m.kind, name: m.name, ...place(got.hit), which: got.which, time: now });
    } else if (now - m.time < HIDDEN && !kept.some((o) => sameOne(o, m))) kept.push(m);
  }
  memory.mobs = [...list.slice(done).filter((m) => now - m.time < HIDDEN && kinds.some((k) => k.id === m.kind)), ...kept];
}
const place = ({ x, y, w, h, off, share }) => ({ x, y, w, h, off, share }); // how well it fits: learnSize measures the best one

/**
 * Asks which regular monsters stand in the things that are not explained yet.
 * A check has time for a few, so each gets its turn. One that stands still and
 * had no monster in it is left alone for a while. What is found joins
 * memory.mobs. Returns { fresh, missed }: how many monsters were found now,
 * and how many things of a monster's size had no monster in them.
 */
export function askThings(frame, things, f, world, memory, now) {
  const kinds = kindsOf(world), made = world?.lookScale ?? 1;
  let fresh = 0, missed = 0;
  if (!kinds.length || !things.length) return { fresh, missed };
  const until = clock.now() + ASK_MS, pad = 2 * f + 4; // a thing's frame is known to a few pixels only
  const asked = (memory.asked ??= new Map()); // where a thing with no monster in it stood -> when it was asked about
  for (const [key, time] of asked) if (now - time >= ASK_AGAIN) asked.delete(key);
  const first = (memory.turn = ((memory.turn ?? 0) + 1) % things.length);
  let looked = 0;
  for (let n = 0; n < things.length && memory.mobs.length < 60; n++) {
    if (looked > 0 && clock.now() > until) break;
    const box = things[(first + n) % things.length];
    const known = () => memory.mobs.filter((m) => overlap(m, box));
    const explained = (list) => list.reduce((sum, m) => sum + m.w * m.h, 0) >= box.w * box.h * 0.5;
    const before = known(), key = [box.x, box.y, box.w, box.h].map((v) => Math.round(v / f / 2)).join();
    if (explained(before) || asked.has(key)) continue; // its monsters are known, or it was none a moment ago and has not moved
    if (before.length) {
      if (now - (memory.crowd ?? -Infinity) < CROWD_MS) continue;
      memory.crowd = now;
    }
    looked += 1;
    let got = 0;
    search: for (const kind of kinds) {
      for (const [which, sprite] of kind.sprites.entries()) {
        if (sprite.w > box.w * 3 || sprite.h > box.h * 3) continue; // far too small a thing to be this monster
        const area = {
          x0: Math.min(box.x, box.x + box.w - sprite.w) - pad, x1: Math.max(box.x, box.x + box.w - sprite.w) + pad,
          y0: Math.min(box.y, box.y + box.h - sprite.h) - pad, y1: Math.max(box.y, box.y + box.h - sprite.h) + pad,
        };
        const more = findSprite(frame, sprite, { area, ...MOB, max: 3, places: 4 }).filter((hit) => !memory.mobs.some((m) => sameOne(m, hit)));
        for (const hit of more) memory.mobs.push({ kind: kind.id, name: kind.name, ...place(hit), which, time: now });
        got += more.length;
        if (more.length && explained(known())) break search; // what was found accounts for the thing
      }
    }
    fresh += got;
    if (got) continue;
    asked.set(key, now);
    const w = box.w - 2 * f, h = box.h - 2 * f; // without the join step, which grew every side by one small pixel
    if (!before.length && kinds.some((m) => w >= m.w * made * 0.6 && w <= m.w * made * 1.8 && h >= m.h * made * 0.6 && h <= m.h * made * 1.8)) missed += 1;
  }
  return { fresh, missed };
}
