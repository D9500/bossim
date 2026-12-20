// Detector types and the counting rules. No DOM.
// A detector looks at one region of the frame and returns one number.
// To teach the system something new, add a type here: nothing else changes.
import { changeRatio, colorRatio, dilate, findAny, findBlobs, findMatches, findSprite, flipImage, makeSprite, resizeImage, shrink, toGray } from "./vision.js";
import { TagWatch } from "./players.js";
import { t } from "./i18n.js";

const LEARN = 40; // moving things to see before "usual size" is known, and before anything is counted by size
const FIT = 0.85; // a thing at least this share of a known boss's size, in width and in height, is taken for that boss
const FIT_FRAMES = 8; // …once it has stayed that big for this many checks in a row (1.6 seconds at 5 checks a second)
const TWICE_MS = 2000; // a boss counts once its picture was found twice within this long: one sighting could be a fluke
const NEAR_MS = 3000; // for this long after a sighting, the boss is looked for around the same place first
// …and there less of its picture is enough: something may be standing in front
// of it. (For the scores see scoreOf in vision.js.)
const AGAIN = { need: 0.45, quick: 0.45, max: 1 };
// A first look needs more. Of the regular monsters that live with any boss of
// the game, the one most like it gets 0.49 (Axe Stump, for Stumpy).
const FIRST = { need: 0.55, max: 1 };
const MOB = { need: 0.5 }; // a regular monster
// In a crowd little of the boss is left to see, and never the same part for
// long. One such glimpse proves nothing; a few of them at one place do. On the
// real cave nothing but the boss came above 0.34, and with four players
// standing on it the boss still passes 0.37 in every third picture or so.
const GLIMPSE = { need: 0.37 };
const GLIMPSE_REST = 150; // a computer that needs more than this many milliseconds for a look into a crowd takes every other one, as long as nothing was glimpsed
const KIN = { need: 0.55, max: 3, places: 8 }; // a regular monster in the place of a glimpse: it is covered up, and what is left has to do
const GLIMPSES = 3; // glimpses that make a sighting, at least…
const WORTH = { over: 0.33, sum: 0.2 }; // …and what they score above what anything in a cave may get has to add up to this: three good ones, or more of the poor ones
const GLIMPSE_MS = 15000; // …when they come within this long
const KIN_GAP = 0.04; // a glimpse has to be this much better than what the map's regular monsters get for the boss's pictures
const SPOT_MS = 4; // how long one check may spend on the places where something big moves
const SWEEP_MS = 8; // …and looking for bosses all over the picture
const NAME_MS = 6; // …and asking which regular monsters stand in the moving things
const FOLLOW_MS = 8; // …and following the regular monsters it knows
const ASK_AGAIN = 2500; // a still thing that had no monster in it is asked about again after this long
const CROWD_MS = 800; // a thing with a known monster in it may hold one more: looked into this often, not on every check
const FOLLOW = 32; // pixels a regular monster may have moved since the check before
const KIN_MS = 45; // …and on telling a boss from a regular monster drawn as big, while that is not known
const FIT_MS = 14; // how long one check may spend on finding out how big the game is drawn
const FIT_REST = 10000; // …and the pause after all sizes were tried in vain
const LIKE = 18; // a size is believed only from a frame whose colours are this near to what is there: at the right size 3 to 18 were measured, at a wrong one 21 and more
const SIZES = Array.from({ length: 54 }, (_, i) => 0.4 * 1.04 ** i); // the enlargements tried, 0.4 to 3.2: one of them is within 2% of any
const PLAIN = 0.85; // a regular monster of which this much fits is in full view, and not a part of a bigger one
const TRIED = 60; // things of a monster's size to try the pictures on, with none found, before saying so

export const TYPES = {
  template: {
    label: t("ספירת תבנית"),
    about: t("סופר כמה פעמים דוגמה שסימנת מופיעה באזור"),
    unit: "",
    defaults: { threshold: 0.9 },
    /** value = number of appearances; boxes = where (relative to the region). */
    run(det, img) {
      if (!det.template) return { value: 0, boxes: [] };
      const hits = findMatches(toGray(img), det.template, { threshold: det.threshold });
      return { value: hits.length, boxes: hits.map((h) => ({ x: h.x, y: h.y, w: det.template.w, h: det.template.h })) };
    },
    key: (det, value) => value,
  },
  color: {
    label: t("אחוז צבע"),
    about: t("מודד איזה חלק מהאזור בצבע שבחרת (למשל מד חיים)"),
    unit: "%",
    defaults: { color: [255, 0, 0], tolerance: 40, trigger: 50 },
    run(det, img) {
      return { value: Math.round(colorRatio(img, det.color, det.tolerance) * 100), boxes: [] };
    },
    key: (det, value) => (value >= det.trigger ? 1 : 0),
  },
  change: {
    label: t("שינוי"),
    about: t("מודד כמה מהאזור השתנה מאז הבדיקה הקודמת"),
    unit: "%",
    defaults: { trigger: 10 },
    run(det, img, memory) {
      const gray = toGray(img);
      const value = Math.round(changeRatio(memory.prev, gray) * 100);
      memory.prev = gray;
      return { value, boxes: [] };
    },
    key: (det, value) => (value >= det.trigger ? 1 : 0),
  },
};

/** The value below which `share` of the numbers fall. */
const quantile = (list, share) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))];

/**
 * How much bigger the game is drawn on screen than its own pixels, worked out
 * from what is seen: every moving thing whose shape fits one of the map's
 * monsters "votes" for the enlargement that would explain it. The value most
 * votes agree on wins. Returns null until enough votes agree.
 */
export function gameScale(votes) {
  if (votes.length < 30) return null;
  const bins = new Map();
  for (const v of votes) bins.set(Math.round(v * 10), (bins.get(Math.round(v * 10)) ?? 0) + 1);
  let top = null;
  for (const bin of bins.keys()) {
    const near = (bins.get(bin - 1) ?? 0) + bins.get(bin) + (bins.get(bin + 1) ?? 0);
    if (!top || near > top.near) top = { bin, near };
  }
  if (top.near < 25 || top.near < votes.length * 0.3) return null;
  const close = votes.filter((v) => Math.abs(v * 10 - top.bin) <= 1.5);
  return close.reduce((a, b) => a + b, 0) / close.length;
}

const clock = globalThis.performance ?? Date;
/** A name in the game's own language, kept in one piece inside a line written right to left. */
const ltr = (text) => `\u2066${text}\u2069`;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Where in the whole shared picture things move: memory.busy, boxes in the
 * coordinates of `frame`, the biggest first. The marked area may be a strip
 * at the bottom, and the boss may come on any platform. Nothing is noted
 * while the whole picture moves (the camera scrolls).
 */
function watchMotion(frame, memory) {
  const full = (frame.gray ??= toGray(frame));
  const f = Math.max(1, Math.ceil(Math.max(full.w, full.h) / 320));
  const g = shrink(full, f), n = g.data.length;
  memory.busy = [];
  if (memory.still?.length !== n) { memory.still = Float32Array.from(g.data); return; }
  const still = memory.still, mask = new Uint8Array(n);
  let moving = 0;
  for (let i = 0; i < n; i++) if (Math.abs(g.data[i] - still[i]) > 28) { mask[i] = 1; moving++; }
  const all = moving > n * 0.4;
  for (let i = 0; i < n; i++) still[i] += (g.data[i] - still[i]) * (all ? 0.5 : mask[i] ? 0.003 : 0.05);
  if (all) return;
  memory.busy = findBlobs(dilate(dilate(mask, g.w, g.h), g.w, g.h), g.w, g.h, 20)
    .map((b) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f })).sort((a, b) => b.w * b.h - a.w * a.h);
}

/**
 * How much like the boss the map's regular monsters are: the best score any of
 * them gets for one of the boss's pictures, each standing alone. Glimpses have
 * to be better than that. Spread over a few checks, like measuring.
 */
function* kinScore(world, boss) {
  const ready = bothWays(framesOf(world, boss).slice(0, 8)).map(({ image, flip }) => makeSprite(flip ? flipImage(image) : image)).filter(Boolean);
  let best = 0;
  for (const m of (world.mobs ?? []).slice(0, 6)) {
    for (const { image } of framesOf(world, m).slice(0, 5)) {
      const w = Math.max(image.width, boss.w ?? 0) + 60, h = Math.max(image.height, boss.h ?? 0) + 60;
      const data = new Uint8ClampedArray(w * h * 4);
      for (let i = 0; i < data.length; i += 4) { data[i] = data[i + 1] = data[i + 2] = 40; data[i + 3] = 255; }
      const x0 = (w - image.width) >> 1, y0 = h - image.height - 20;
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) {
          const p = (y * image.width + x) * 4;
          if (image.data[p + 3] >= 128) data.set(image.data.subarray(p, p + 3), ((y + y0) * w + x + x0) * 4);
        }
      }
      const alone = { width: w, height: h, data };
      for (const sprite of ready) {
        best = Math.max(best, findAny(alone, [sprite], { area: () => ({ x0: 0, y0: 0, x1: w, y1: h }), need: 0.2 })?.hit.score ?? 0);
        yield;
      }
    }
  }
  return best;
}

/**
 * What is left of a glimpse at `hit` once the regular monsters there are
 * covered up: the score of `sprite` again, 0 when nothing is. A small monster
 * alone, in the right pose and before the right wall, is enough like a part
 * of its big kin; one that merely stands in front of the boss is not all
 * there is to see.
 */
export function withoutKin(frame, hit, sprite, world) {
  const pad = 24, x0 = Math.max(0, Math.floor(hit.x) - pad), y0 = Math.max(0, Math.floor(hit.y) - pad);
  const w = Math.min(frame.width, Math.ceil(hit.x + hit.w) + pad) - x0, h = Math.min(frame.height, Math.ceil(hit.y + hit.h) + pad) - y0;
  const part = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) part.data.set(frame.data.subarray(((y + y0) * frame.width + x0) * 4, ((y + y0) * frame.width + x0 + w) * 4), y * w * 4);
  const others = [];
  for (const kind of kindsOf(world)) for (const one of kind.sprites) if (one.w <= w && one.h <= h) others.push(...findSprite(part, one, KIN));
  for (const o of others) {
    for (let y = Math.max(0, o.y); y < Math.min(h, o.y + o.h); y++) for (let x = Math.max(0, o.x); x < Math.min(w, o.x + o.w); x++) part.data.set([255, 0, 255], (y * w + x) * 4);
  }
  if (!others.length) return hit.score;
  const x = hit.x - x0, y = hit.y - y0;
  return findAny(part, [sprite], { area: () => ({ x0: x - 3, x1: x + 3, y0: y - 3, y1: y + 3 }), need: 0.1, least: 0.1 })?.hit.score ?? 0;
}

/**
 * Looks for a boss that is mostly hidden: closely, in one of the places where
 * something moves (or where it was glimpsed a moment ago), for what little of
 * it can be seen. Returns the newest glimpse once enough of them agree on a
 * place (GLIMPSES, WORTH), or null. What is glimpsed twice in exactly the same way is a part of
 * the scenery: that place is left alone.
 */
function glimpse(frame, world, boss, sprites, state, memory, now) {
  const kin = (memory.kinBars ??= new Map()), name = `${world.mapId ?? ""}:${boss.id}`;
  if (!kin.has(name)) kin.set(name, { bar: null, work: kinScore(world, boss) });
  const known = kin.get(name);
  if (known.bar === null) {
    for (const until = clock.now() + FIT_MS; known.bar === null && clock.now() < until;) {
      const { done, value } = known.work.next();
      if (done) known.bar = Math.max(GLIMPSE.need, value + KIN_GAP);
    }
    return null;
  }
  // Before the size is known, so little of a picture tells nothing. And a boss
  // too much like the others is left to a good look.
  if (!memory.pic?.settled || known.bar >= FIRST.need) return null;
  state.glimpses = (state.glimpses ?? []).filter((g) => now - g.time < GLIMPSE_MS);
  state.scenery = (state.scenery ?? []).filter((g) => now - g.time < 60000);
  const last = state.glimpses.at(-1), { w, h } = sprites[0];
  const busy = (memory.busy ?? []).filter((b) => b.w >= w * 0.4 && b.h >= h * 0.4).slice(0, 5);
  if (state.rest) { state.rest = false; return null; }
  const began = clock.now();
  state.round = (state.round ?? 0) + 1;
  const within = (b) => (s) => ({ x0: b.x - s.w * 0.4, x1: b.x + b.w - s.w * 0.6, y0: b.y - s.h * 0.4, y1: b.y + b.h - s.h * 0.6 });
  const around = (g) => (s) => ({ x0: g.middle - s.w / 2 - 50, x1: g.middle - s.w / 2 + 50, y0: g.feet - s.h - 30, y1: g.feet - s.h + 30 });
  // Around the last glimpse, or in the biggest crowd: on every check. The other places take turns, in every other one.
  const areas = last && now - last.time < NEAR_MS ? [around(last)] : busy.slice(0, 1).map(within);
  const others = last && now - last.time < NEAR_MS ? busy : busy.slice(1);
  if (others.length && state.round % 2) areas.push(within(others[(state.round >> 1) % others.length]));
  let got = null;
  for (const area of areas) got ??= findAny(frame, sprites, { area, need: known.bar });
  const plain = got && withoutKin(frame, got.hit, sprites[got.which], world) >= known.bar;
  state.rest = clock.now() - began > GLIMPSE_REST && !state.glimpses.length;
  if (!plain) return null;
  const { hit, which } = got;
  const one = { middle: hit.x + hit.w / 2, feet: hit.y + hit.h, score: hit.score, which, time: now };
  const alike = (g) => g.which === which && Math.abs(g.middle - one.middle) < 2 && Math.abs(g.feet - one.feet) < 2 && Math.abs(g.score - one.score) < 0.012;
  const near = (g, room) => Math.abs(g.middle - one.middle) < room && Math.abs(g.feet - one.feet) < room;
  if (state.glimpses.some(alike)) state.scenery.push(one);
  if (state.scenery.some((g) => near(g, 12))) {
    state.glimpses = state.glimpses.filter((g) => !near(g, 12));
    return null;
  }
  state.glimpses.push(one);
  const agree = state.glimpses.filter((g) => near(g, Math.min(200, 60 + (now - g.time) * 0.03))); // it walks on meanwhile
  return agree.length >= GLIMPSES && agree.reduce((sum, g) => sum + g.score - WORTH.over, 0) >= WORTH.sum ? { hit, which } : null;
}

/**
 * Looks for the map's bosses by their pictures, anywhere in `frame`: the whole
 * shared picture, not only the marked area (a boss is too important to miss
 * because a corner of it sticks out of the area).
 * `world.looks[id].sprites` are the pictures, ready for findSprite (see
 * looks.js). Three places to look, until it is found: around where it was seen
 * a moment ago, with every picture; where something big moved in the check
 * before (memory.spots), more closely, as it may be half hidden in a fight;
 * and all over the picture, a few of the pictures in every check, all of them
 * within a second or two. When all that finds nothing, it may be hidden in a
 * crowd: see glimpse.
 * Returns { found, watched }. `found`: the bosses seen in this check, each
 * { id, name, x, y, w, h, share, sure }; `sure` from the second sighting
 * within TWICE_MS. `watched`: the bosses that have pictures to go by.
 */
export function seekBosses(frame, world, memory, now) {
  const found = [], watched = [];
  memory.boss ??= {};
  for (const boss of world?.bosses ?? []) {
    const sprites = world.looks?.[boss.id]?.sprites;
    if (!sprites?.length) continue;
    watched.push(boss);
    const state = (memory.boss[boss.id] ??= { at: null, seen: [] });
    let hit = null, which = 0;
    if (state.at && now - state.at.time < NEAR_MS) {
      const middle = state.at.x + state.at.w / 2, feet = state.at.y + state.at.h; // the feet stay put while the picture changes size
      for (let n = 0; n < sprites.length; n++) {
        const i = (state.at.which + n) % sprites.length; // the picture that fitted last time first
        const x = middle - sprites[i].w / 2, y = feet - sprites[i].h;
        const got = findSprite(frame, sprites[i], { area: { x0: x - 56, y0: y - 56, x1: x + 56, y1: y + 56 }, ...AGAIN })[0];
        if (got && (!hit || got.score > hit.score)) [hit, which] = [got, i];
        if (hit && hit.score >= 0.8) break;
      }
    }
    /** Tries the pictures one after the other, going on next time from where this one stopped. */
    const tryAll = (turn, least, until, look) => {
      let looked = 0;
      while (!hit && looked < sprites.length && (looked < least || clock.now() < until)) {
        which = ((state[turn] ?? 0) + looked) % sprites.length;
        hit = look(sprites[which]) ?? null;
        looked += 1;
      }
      state[turn] = ((state[turn] ?? 0) + looked) % sprites.length;
    };
    const spots = (memory.spots ?? []).filter((b) => b.w >= sprites[0].w * 0.5 && b.h >= sprites[0].h * 0.6).slice(0, 2);
    if (spots.length) {
      tryAll("nextSpot", 1, clock.now() + SPOT_MS, (sprite) => {
        for (const b of spots) {
          const area = { x0: b.x - sprite.w * 0.4, y0: b.y - sprite.h * 0.4, x1: b.x + b.w - sprite.w * 0.6, y1: b.y + b.h - sprite.h * 0.6 };
          const got = findSprite(frame, sprite, { area, ...FIRST, quick: 0.5 })[0];
          if (got) return got;
        }
        return null;
      });
    }
    if (!hit) {
      state.sweeps = (state.sweeps ?? 0) + 1;
      const top = state.sweeps % 3 === 0; // now and then: is its lower half behind something?
      tryAll("next", 2, clock.now() + SWEEP_MS, (sprite) => findSprite(frame, sprite, { ...FIRST, top })[0]);
    }
    let crowded = false;
    if (!hit) {
      const got = glimpse(frame, world, boss, sprites, state, memory, now);
      if (got) [hit, which, crowded] = [got.hit, got.which, true];
    }
    state.seen = state.seen.filter((time) => now - time < TWICE_MS);
    if (!hit) continue;
    state.at = { x: hit.x, y: hit.y, w: hit.w, h: hit.h, time: now, which };
    state.seen.push(now);
    found.push({ id: boss.id, name: boss.name ?? "", x: hit.x, y: hit.y, w: hit.w, h: hit.h, share: hit.share, off: hit.off, which, sure: crowded || state.seen.length >= 2 });
  }
  return { found, watched };
}

/** The map's regular monsters that have pictures to go by: [{ id, name, w, h, sprites }]. */
const kindsOf = (world) => (world?.mobs ?? []).map((m) => ({ ...m, name: m.name ?? "", sprites: world.looks?.[m.id]?.sprites ?? [] })).filter((kind) => kind.sprites.length);
/** Two frames around the same monster: their middles are less than half a monster apart. */
const sameOne = (a, b) => Math.abs(a.x + a.w / 2 - b.x - b.w / 2) < Math.min(a.w, b.w) * 0.5 && Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < Math.min(a.h, b.h) * 0.5;

/**
 * Follows the regular monsters that were found before (memory.mobs, in the
 * coordinates of `frame`): each is looked for around where it stood. The
 * picture that fitted last is tried first, then the one that came after it
 * the last time (an animation goes round), then the others. One that is not
 * found stays for a moment (something may be in front of it) and is dropped
 * after that. A check has FOLLOW_MS for this: the monsters it did not get to
 * stay as they are, and go first in the next check.
 */
function followMobs(frame, world, memory, now) {
  const kinds = kindsOf(world);
  const list = memory.mobs ?? [];
  const after = (memory.after ??= {}); // "kind:picture" -> the picture that fitted next
  const until = clock.now() + FOLLOW_MS;
  const kept = [];
  let done = 0;
  for (; done < list.length; done++) {
    if (done >= 2 && clock.now() > until) break;
    const m = list[done];
    const kind = kinds.find((k) => k.id === m.kind);
    if (!kind) continue;
    const middle = m.x + m.w / 2, feet = m.y + m.h; // the feet stay put while the picture changes size
    const order = [m.which];
    const guess = after[`${m.kind}:${m.which}`];
    if (guess !== undefined && guess !== m.which) order.push(guess);
    for (let n = 1; n < kind.sprites.length; n++) {
      const i = (m.which + n) % kind.sprites.length;
      if (i !== guess) order.push(i);
    }
    let hit = null, which = m.which;
    for (const i of order) {
      const sprite = kind.sprites[i];
      if (!sprite) continue;
      const x = middle - sprite.w / 2, y = feet - sprite.h;
      // Of two that stand close, the one nobody follows yet.
      hit = findSprite(frame, sprite, { area: { x0: x - FOLLOW, y0: y - FOLLOW, x1: x + FOLLOW, y1: y + FOLLOW }, ...MOB, max: 2, places: 3 }).find((got) => !kept.some((o) => sameOne(o, got))) ?? null;
      if (hit) { which = i; break; }
    }
    if (hit) {
      if (which !== m.which) after[`${m.kind}:${m.which}`] = which;
      kept.push({ kind: m.kind, name: m.name, x: hit.x, y: hit.y, w: hit.w, h: hit.h, which, off: hit.off, share: hit.share, time: now });
    } else if (now - m.time < 1200 && !kept.some((o) => sameOne(o, m))) kept.push(m);
  }
  const waiting = list.slice(done).filter((m) => now - m.time < 1200 && kinds.some((k) => k.id === m.kind));
  memory.mobs = [...waiting, ...kept];
}

/**
 * Asks which regular monsters stand in the moving things that are not
 * explained yet. `things` are in small-picture units (times `f` = frame
 * pixels), `at` is where the marked area sits in `frame`. A check has time for
 * a few things, so each gets its turn over a few checks; a thing that stands
 * still and had no monster in it is left alone for a while, and so is one
 * that already has a known monster in it. What is found joins memory.mobs.
 * Returns { fresh, missed }: how many monsters were found now, and how many
 * things of a monster's size had no monster in them.
 */
function askThings(frame, at, things, f, world, memory, now, made) {
  const kinds = kindsOf(world);
  let fresh = 0, missed = 0;
  if (!kinds.length || !things.length) return { fresh, missed };
  const until = clock.now() + NAME_MS;
  const pad = 2 * f + 4; // a thing's frame is known to a few pixels only
  const asked = (memory.asked ??= new Map()); // where a thing with no monster in it stood -> when it was asked about
  for (const [key, time] of asked) if (now - time >= ASK_AGAIN) asked.delete(key);
  const first = (memory.turn = ((memory.turn ?? 0) + 1) % things.length);
  let looked = 0;
  for (let n = 0; n < things.length && memory.mobs.length < 60; n++) {
    if (looked > 0 && clock.now() > until) break;
    const b = things[(first + n) % things.length];
    const box = { x: at.x + b.x * f, y: at.y + b.y * f, w: b.w * f, h: b.h * f };
    const known = () => memory.mobs.filter((m) => overlap(m, box));
    const explained = (inside) => inside.reduce((sum, m) => sum + m.w * m.h, 0) >= box.w * box.h * 0.5;
    const inside = known();
    if (explained(inside)) continue; // the monsters in it are known
    const key = `${b.x >> 1},${b.y >> 1},${b.w >> 1},${b.h >> 1}`;
    if (asked.has(key)) continue; // it has not moved, and it was no monster a moment ago
    if (inside.length) {
      if (now - (memory.crowd ?? -Infinity) < CROWD_MS) continue;
      memory.crowd = now;
    }
    looked += 1;
    let got = 0;
    search: for (const kind of kinds) {
      for (let which = 0; which < kind.sprites.length; which++) {
        const sprite = kind.sprites[which];
        if (sprite.w > box.w * 3 || sprite.h > box.h * 3) continue; // far too small a thing to be this monster
        const area = {
          x0: Math.min(box.x, box.x + box.w - sprite.w) - pad, x1: Math.max(box.x, box.x + box.w - sprite.w) + pad,
          y0: Math.min(box.y, box.y + box.h - sprite.h) - pad, y1: Math.max(box.y, box.y + box.h - sprite.h) + pad,
        };
        let more = 0;
        for (const hit of findSprite(frame, sprite, { area, ...MOB, max: 3, places: 4 })) {
          if (memory.mobs.some((m) => sameOne(m, hit))) continue;
          memory.mobs.push({ kind: kind.id, name: kind.name, x: hit.x, y: hit.y, w: hit.w, h: hit.h, which, off: hit.off, share: hit.share, time: now });
          more += 1;
        }
        got += more;
        if (more && explained(known())) break search; // what was found accounts for the thing
      }
    }
    fresh += got;
    if (!got) asked.set(key, now);
    const sized = kinds.some((m) => b.rw >= m.w * made * 0.6 && b.rw <= m.w * made * 1.8 && b.rh >= m.h * made * 0.6 && b.rh <= m.h * made * 1.8);
    if (!got && !inside.length && sized) missed += 1;
  }
  return { fresh, missed };
}

/** A monster's frame at `size` times its own size, ready for findSprite, or null when that is too small to go by. Kept, as the same ones are asked for again. */
function sized({ image, flip }, size, memory) {
  const kept = (memory.sized ??= new Map()); // image -> { "size:flip": sprite }
  if (!kept.has(image)) kept.set(image, {});
  const key = `${size.toFixed(3)}:${flip}`;
  const made = kept.get(image);
  if (!(key in made)) {
    const picture = resizeImage(image, size);
    made[key] = Math.min(picture.width, picture.height) < 24 ? null : makeSprite(flip ? flipImage(picture) : picture);
  }
  return made[key];
}

/** Both ways round of some frames ({ pose, image }). */
const bothWays = (frames) => frames.flatMap(({ image }) => [{ image, flip: false }, { image, flip: true }]);

/**
 * Which of the frames `ones`, and how big, is nearest to what stands at `hit`:
 * { size, off }, or null when none is like it. The sizes tried are those that
 * make a frame `from` to `to` times as high as `hit`; the best is then worked
 * out finely. It stops after every try, so that it can be spread over a few
 * checks (a few hundred tries are too much for one); `measure` does it at once.
 */
function* measuring(frame, hit, ones, from, to, memory) {
  const middle = hit.x + hit.w / 2, feet = hit.y + hit.h, room = hit.h * 0.35;
  const look = (one, size) => {
    const sprite = sized(one, size, memory);
    const area = sprite && { x0: middle - sprite.w / 2 - room, x1: middle - sprite.w / 2 + room, y0: feet - sprite.h - room * 0.5, y1: feet - sprite.h + room };
    return sprite && findSprite(frame, sprite, { area, quick: 0.5, max: 1, places: 3 })[0];
  };
  let best = null;
  for (const one of ones) {
    for (let high = from; high <= to * 1.001; high *= 1.08) {
      const size = Math.round(high * hit.h / one.image.height * 50) / 50; // round sizes, so that they are asked for again
      const got = look(one, size);
      if (got && (!best || got.off < best.off)) best = { one, size, off: got.off };
      yield;
    }
  }
  if (!best) return null;
  const fine = [];
  for (let part = -0.06; part < 0.061; part += 0.01) {
    const got = look(best.one, best.size * (1 + part));
    if (got) fine.push({ size: best.size * (1 + part), off: got.off });
    yield;
  }
  const least = Math.min(...fine.map((got) => got.off)), near = fine.filter((got) => got.off <= least * 1.1 + 0.2);
  return near.length ? { size: near.reduce((sum, got) => sum + got.size, 0) / near.length, off: least } : best;
}

function measure(...args) {
  const work = measuring(...args);
  for (;;) { const { done, value } = work.next(); if (done) return value; }
}

/**
 * Takes note of a size the game seems to be drawn at. Once two of the last few
 * agree on the one the pictures were prepared for, the size is settled:
 * memory.pic.settled. When they agree on another, that is returned, for the
 * pictures to be prepared again; until then nothing is settled. A pair that
 * fits clearly worse than another one measured here is no proof: on a screen
 * twice as big, a small monster fits somewhere inside a big one, more or less.
 */
function noteSize({ size, off }, made, memory) {
  const { sizes } = memory.pic;
  if (off > LIKE) return null;
  const other = sizes.find((o) => Math.abs(o.size / size - 1) < 0.02);
  sizes.push({ size, off });
  if (sizes.length > 6) sizes.splice(sizes.findIndex((o) => o.off === Math.max(...sizes.map((one) => one.off))), 1); // the worst one goes
  if (!other) return null;
  const agreed = (other.size + size) / 2, best = Math.min(other.off, off);
  if (sizes.some((o) => o.off < best * 0.7 && Math.abs(o.size / agreed - 1) >= 0.03)) return null;
  if (Math.abs(agreed / made - 1) < 0.025) {
    memory.pic.settled = true;
    memory.sized = undefined; // not needed any more
    return null;
  }
  return Math.abs(agreed - 1) < 0.015 ? 1 : Math.round(agreed * 1000) / 1000;
}

const framesOf = (world, m) => world?.looks?.[m.id]?.images ?? [];

/**
 * A boss and its small kin are often drawn alike. On a screen where the game
 * is drawn twice as big, a regular monster is as big as a boss, and passes for
 * one. So until the size is settled, what looks like a boss is compared with
 * the regular monsters as well, drawn that big. Returns { boss, best }: whether
 * the boss is the nearer one, and what was measured on the nearer one. Spread
 * over a few checks, like measuring.
 */
function* comparing(frame, hit, world, memory) {
  const looks = world.looks[hit.id], sprite = looks.sprites[hit.which];
  const own = framesOf(world, hit).filter((f) => f.pose === sprite.pose).map(({ image }) => ({ image, flip: sprite.flip }));
  const kin = bothWays((world.mobs ?? []).slice(0, 4).flatMap((m) => framesOf(world, m).slice(0, 5)));
  const as = own.length ? yield* measuring(frame, hit, own, 0.8, 1.35, memory) : null;
  const other = kin.length ? yield* measuring(frame, hit, kin, 0.8, 1.45, memory) : null;
  const boss = !other || (as ? as.off <= other.off : false) || !own.length;
  return { boss, best: boss ? as : other };
}

/**
 * Finds out how big the game is drawn in `frame`, when the pictures as they
 * were prepared do not fit what is there: the map's regular monsters (on a map
 * without any, its bosses) are looked for at one size after the other, a few
 * in every check. `guess`: a size to begin with, if there is one. Returns what
 * was measured on a monster that was found, or null for now.
 */
export function seekSize(frame, world, memory, now, guess = null) {
  const state = (memory.sizing ??= { order: null, next: 0, rest: 0 });
  if (now < state.rest) return null;
  const regular = (world?.mobs ?? []).some((m) => framesOf(world, m).length);
  if (!state.order) {
    const from = state.from ?? guess ?? world?.lookScale ?? 1;
    const off = (size) => Math.abs(Math.log(size / from));
    const ones = bothWays((regular ? world.mobs : world?.bosses ?? []).slice(0, 3).flatMap((m) => framesOf(world, m).slice(0, 3)));
    state.order = [...SIZES].sort((a, b) => off(a) - off(b)).flatMap((size) => ones.map((one) => ({ one, size })));
    state.next = 0;
  }
  const until = clock.now() + FIT_MS;
  for (let looked = 0; state.next < state.order.length && (looked < 1 || clock.now() < until); looked++) {
    const { one, size } = state.order[state.next++];
    const sprite = sized(one, size, memory);
    const hit = sprite && findSprite(frame, sprite, { need: regular ? 0.65 : 0.8, max: 1, places: 3 })[0];
    const got = hit && measure(frame, hit, [one], 0.75, 1.45, memory); // about this size; which one exactly?
    if (!got || got.off > LIKE) continue;
    state.order = null;
    state.from = got.size; // the next search begins there
    return got;
  }
  if (state.next >= state.order.length) Object.assign(state, { order: null, from: null, rest: now + FIT_REST });
  return null;
}

/**
 * Boss watch. It alerts on one thing only: a boss of the current map whose own
 * picture is found on the shared screen ("verified"). Size alone does not
 * alert: on a busy map, a few regular monsters with damage numbers over them
 * are as big as a boss, and that is not a boss.
 *  - The map's bosses are looked for by their pictures (seekBosses) all over
 *    the shared picture, on every check, whatever else is going on: this needs
 *    no learning, and it keeps working while the picture scrolls.
 *  - Inside the marked area the still background is learned, and what differs
 *    from it is a "thing". Things with a name tag are players: left alone, and
 *    reported as `players`. In the others the map's regular monsters are
 *    looked for by their pictures, and then followed (`mobs`: their frames,
 *    `named`: how many of each); that also shows whether the pictures fit
 *    this screen at all (`fits`). They never alert.
 *  - `det.bySize` (off unless the user switches it on) adds the older rule,
 *    which counts without any picture: a thing bigger than the regular ones by
 *    `percent` or more, in both width and height (two regular ones side by
 *    side are wide, not tall, so they do not count). "Regular" is the bigger
 *    of two references: the largest regular monster of the map (`world.ref`,
 *    in game pixels) times how much the game is enlarged on screen (see
 *    gameScale), and the size that 90% of the things seen here stay under.
 *    Nothing is counted by size before the second one is known. A boss the map
 *    is known to have is counted by its own size as well: see FIT in the code.
 * The value is how many counted things are on screen now; it stays for `hold`
 * seconds after the last sighting, so one that is hidden for a moment is not
 * counted twice. `watch` says what the alert goes by: "picture", "size",
 * "both", "loading" (the pictures are on their way) or "none"; `why` says
 * why there is no picture to go by: "map" (the map is not known), "boss" (it
 * has no boss), "off" (the user switched its boss off), "art" (pictures are
 * switched off on the page), "picture" (the boss has none). `cost` says how
 * long the search for the boss, the following of known monsters, the asking
 * about new things and the search for the right size took in this check, in
 * milliseconds. `wantScale`: the pictures are to be prepared at this size, as
 * that is how big the game was found to be drawn (see seekSize).
 */
TYPES.outlier = {
  label: t("התראת בוס"),
  about: t("מתריע כשהבוס של המפה מופיע, אחרי אימות לפי התמונה שלו. מפלצות רגילות מזוהות ולא מפעילות התראה"),
  unit: "",
  counts: true,
  countLabel: t("התראות שנספרו"),
  stableFrames: 3,
  from: 0, // a boss that is already there when the watch begins is an alert too
  defaults: { percent: 20, scale: 1, hold: 8, again: 5, sound: true, ignorePlayers: true, playerSound: true, bySize: false },
  run(det, img, memory, now = Date.now(), world = null) {
    const frame = world?.frame?.() ?? img; // the whole shared picture, when the engine hands it over
    const at = world?.frame && world.at ? world.at : { x: 0, y: 0 }; // where the marked area is in it
    const bySize = Boolean(det.bySize);
    const held = () => (now - (memory.lastSeen ?? -Infinity) < det.hold * 1000 ? memory.held : 0);
    const made = world?.lookScale ?? 1; // the enlargement the pictures were prepared for
    const mapId = world?.mapId ?? null;
    const size = `${frame.width}x${frame.height}`; // another size of picture: the game may be drawn at another size too
    if (!memory.pic || memory.pic.scale !== made || memory.pic.map !== mapId || memory.pic.size !== size) Object.assign(memory, { pic: { scale: made, map: mapId, size, tried: 0, known: 0, busy: 0, settled: false, sizes: [], probes: 0, odd: 0, quick: 1, patience: 15, again: 0, work: null }, mobs: [], after: {}, asked: new Map(), spots: [], sizing: undefined, sized: undefined });

    // The bosses, by their pictures. Only one that was found twice in a row counts.
    const cost = { seek: clock.now(), follow: 0, ask: 0, size: 0 }; // milliseconds each part of this check took
    const { found, watched } = seekBosses(frame, world, memory, now);
    if (watched.length) watchMotion(frame, memory);
    cost.seek = clock.now() - cost.seek;
    cost.follow = clock.now();
    followMobs(frame, world, memory, now);
    cost.follow = clock.now() - cost.follow;
    let wantScale = null;
    const sure = found.filter((b) => {
      if (!b.sure || memory.pic.settled) return b.sure;
      if (b.off <= LIKE && b.share >= 0.85) return true; // plainly the boss: of the regular monsters that live with any boss, drawn at any size, none came nearer than 25
      const state = memory.boss[b.id];
      if (!state.kin || now - state.kin.last > NEAR_MS) state.kin = { boss: false, work: comparing(frame, b, world, memory) }; // once for every appearance
      state.kin.last = now;
      for (const until = clock.now() + KIN_MS; state.kin?.work && clock.now() < until;) {
        const { done, value } = state.kin.work.next();
        if (!done) continue;
        // Neither of them near: the pictures do not fit yet. Nothing is decided, and it is asked again.
        state.kin = value.boss || value.best?.off <= LIKE ? { boss: value.boss, work: null, last: now } : null;
        if (value.best) wantScale ??= noteSize(value.best, made, memory);
      }
      return Boolean(state.kin?.boss);
    });
    memory.mobs = memory.mobs.filter((m) => !sure.some((b) => overlap(b, { x: m.x + m.w / 2, y: m.y + m.h / 2, w: 0, h: 0 }))); // nothing "regular" inside a boss
    const sureBoxes = sure.map((b) => ({ x: b.x - at.x, y: b.y - at.y, w: b.w, h: b.h, name: b.name }));
    const all = world?.bosses ?? [];
    const pending = all.filter((m) => world.looks?.[m.id]?.state === "loading");
    const blind = all.filter((m) => !watched.includes(m) && !pending.includes(m)); // no picture to go by
    const watch = watched.length ? (bySize ? "both" : "picture") : bySize ? "size" : pending.length ? "loading" : "none";
    const why = watched.length ? null : !world ? "map" : !all.length ? (world.muted?.length ? "off" : "boss") : pending.length ? "loading" : world.looksOff ? "art" : "picture";
    const names = (list) => list.map((m) => ltr(m.name ?? "")).join(", ");
    const lines = [];
    if (sure.length) lines.push(t`על המסך עכשיו, מאומת לפי התמונה: ${sure.map((b) => ltr(`${b.name} ${Math.round(b.share * 100)}%`)).join(", ")}`);
    else if (watched.length) lines.push(t`מחפש לפי התמונה: ${names(watched)}`);
    if (pending.length) lines.push(t`טוען את התמונות של ${names(pending)}`);
    if (blind.length) {
      lines.push(world.looksOff ? t("הצגת התמונות כבויה בהגדרות התצוגה, ולכן אין זיהוי לפי תמונה")
        : bySize ? t`אין תמונה של ${names(blind)}, הוא נספר לפי גודל בלבד` : t`אין תמונה של ${names(blind)}, ולכן אין עליו התראה`);
    }
    if (!all.length) {
      lines.push(!world ? t("המפה לא ידועה, ולכן אין בוס לחפש")
        : world.muted?.length ? t`ההתראה על ${world.muted.map(ltr).join(", ")} כבויה לפי בחירתך`
        : t("אין בוס במפה הזאת לפי נתוני המשחק, ולכן אין על מה להתריע"));
    }
    const hasLooks = kindsOf(world).length > 0;
    /** Every way out of this check: what is counted, and what is said about it. `big`: things counted by size. */
    const answer = (big, more, rest = {}) => {
      const extra = big.filter((g) => !sureBoxes.some((b) => overlap(g, b))); // a boss counted both ways is one boss
      const count = sure.length + extra.length;
      if (!held() || !memory.seenBosses) memory.seenBosses = []; // a new appearance: nobody was seen in it yet
      if (count) {
        memory.held = Math.max(count, held());
        memory.lastSeen = now;
        for (const b of sure) if (!memory.seenBosses.some((o) => o.id === b.id)) memory.seenBosses.push({ id: b.id, name: b.name });
      }
      // The regular monsters that are followed now. Enough of them found: the pictures fit this screen.
      const tally = new Map();
      for (const m of memory.mobs) tally.set(m.name, (tally.get(m.name) ?? 0) + 1);
      const named = [...tally].map(([name, count]) => ({ name, count }));
      const sizeKnown = memory.pic.settled || !(world?.mobs ?? []).some((m) => framesOf(world, m).length); // drawn bigger, a monster may pass for its own picture too
      const fits = !hasLooks ? null : memory.pic.known >= 3 && sizeKnown ? true : memory.pic.tried >= TRIED ? false : null;
      const regular = named.length ? t`מפלצות רגילות שזוהו עכשיו: ${named.map((m) => ltr(`${m.name} ×${m.count}`)).join(", ")}`
        : fits === false ? t("אף מפלצת לא זוהתה כאן לפי תמונה. אם יש מפלצות על המסך, המשחק כנראה מוצג בגודל אחר, ואז גם הבוס לא יזוהה") : "";
      return {
        value: held(), boxes: [...sureBoxes, ...extra], bosses: [...memory.seenBosses],
        here: sure.map(({ id, x, y, w, h }) => ({ id, x, y, w, h })), // the bosses seen in this very check, in the pixels of the whole picture
        mobs: memory.mobs.map((m) => ({ x: m.x - at.x, y: m.y - at.y, w: m.w, h: m.h, name: m.name })), named, fits,
        watch, why, cost, info: [...lines, regular, ...more].filter(Boolean).join(". "), ...rest,
      };
    };

    const full = (img.gray ??= toGray(img));
    const f = Math.max(1, Math.ceil(Math.max(full.w, full.h) / 320)); // work on a small copy: faster, less noise
    const g = shrink(full, f);
    const n = g.data.length;
    if (!memory.bg || memory.bg.length !== n) {
      Object.assign(memory, { bg: Float32Array.from(g.data), sizes: [], votes: [], fit: null });
      return answer([], [t("לומד את הרקע")]);
    }
    const bg = memory.bg;
    const mask = new Uint8Array(n);
    let moving = 0;
    for (let i = 0; i < n; i++) if (Math.abs(g.data[i] - bg[i]) > 28) { mask[i] = 1; moving++; }
    const near = dilate(mask, g.w, g.h);
    const blobs = moving > n * 0.4 ? [] : findBlobs(near, g.w, g.h, Math.max(6, n * 0.0004));
    // Real size in frame pixels: the join step grew every side by one small pixel.
    for (const b of blobs) Object.assign(b, { rw: Math.max(1, b.w - 2) * f, rh: Math.max(1, b.h - 2) * f });
    const scale = (b) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f });
    memory.spots = blobs.map((b) => ({ x: at.x + b.x * f, y: at.y + b.y * f, w: b.w * f, h: b.h * f })).sort((a, b) => b.w * b.h - a.w * a.h); // the biggest first
    const unit = (memory.scale ?? 1) * (det.scale ?? 1);
    // The tag hangs a few pixels under the feet and, on a dark map, only its
    // letters stand out, so it is often a separate little thing: look below too.
    const withTagSpace = (b) => {
      const under = Math.max(24 * unit, b.h * f * 0.35), side = 6 * unit;
      return { x: b.x * f - side, y: b.y * f, w: b.w * f + 2 * side, h: b.h * f + under };
    };
    const cell = (x, y) => Math.min(g.h - 1, Math.floor(y / f)) * g.w + Math.min(g.w - 1, Math.floor(x / f));
    /** How much of the place above a line of letters something stands in. */
    const body = (line) => {
      const mid = line.x + line.w / 2, top = line.y - 45 * unit, end = line.y - 3 * unit;
      if (end < 12 * unit) return null; // the feet are at the top edge of the marked area
      let all = 0, hits = 0;
      for (let y = Math.max(0, top); y < end; y += f) for (let x = Math.max(0, mid - 22 * unit); x < Math.min(img.width, mid + 22 * unit); x += f) { all += 1; hits += mask[cell(x, y)]; }
      return all ? hits / all : null;
    };
    memory.tags ??= new TagWatch();
    const tags = det.ignorePlayers === false || !blobs.length ? [] : memory.tags.find(img, blobs.map(withTagSpace), unit, now, body);
    if (det.ignorePlayers !== false && moving <= n * 0.4) memory.tags.learn(img, (x, y) => !near[cell(x, y)]); // the letters of the still background, where nothing is in front of it
    // A monster that is followed by its picture stays a monster, whatever letters are under it.
    const isMob = (b) => memory.mobs.some((m) => {
      if (m.time !== now || b.w * f > m.w * 1.35 || b.h * f > m.h * 1.35) return false;
      const x = at.x + b.x * f, y = at.y + b.y * f;
      return (Math.min(m.x + m.w, x + b.w * f) - Math.max(m.x, x)) >= b.w * f * 0.6 && (Math.min(m.y + m.h, y + b.h * f) - Math.max(m.y, y)) >= b.h * f * 0.6;
    });
    for (const tag of tags) tag.boxes = tag.boxes.map((i) => blobs[i]).filter((b) => !isMob(b));
    const people = tags.filter((tag) => tag.boxes.length);
    const tagged = [...new Set(people.flatMap((tag) => tag.boxes))];
    const things = blobs.filter((b) => !tagged.includes(b)); // monsters and everything else without a name tag

    const learned = memory.sizes.length >= LEARN
      ? { w: quantile(memory.sizes.map((s) => s[0]), 0.9), h: quantile(memory.sizes.map((s) => s[1]), 0.9) }
      : null;
    const auto = world?.mobs?.length ? gameScale(memory.votes) : null;
    if (auto) memory.scale = auto;
    const k = auto ? auto * (det.scale ?? 1) : (det.scale ?? 1) * (world?.frameScale ?? 1);
    const known = world?.ref ? { w: world.ref.w * k, h: world.ref.h * k } : null;
    const ref = learned ? { w: Math.max(known?.w ?? 0, learned.w), h: Math.max(known?.h ?? 0, learned.h) } : null;
    const grow = 1 + det.percent / 100;
    const big = bySize && ref ? things.filter((b) => b.rw >= ref.w * grow && b.rh >= ref.h * grow) : [];
    // By size, a boss this map is known to have: its size is known, so what
    // was seen on screen must not hide it. Regular monsters walk side by side
    // all the time, and those pairs raise the "seen" width above a boss that
    // is less than twice as wide; the rule above then never counts the boss on
    // its own. So a thing that fits a boss in width and in height counts too.
    // A pair is as wide, but not as tall. A monster hopping over another, or
    // numbers floating above a pair, are that tall only for a moment: the
    // thing has to stay that big for FIT_FRAMES checks in a row. And the
    // enlargement must be known from the screen: with a wrong one, every
    // regular monster would fit.
    // This never counts anything smaller than the map's own bar (its largest
    // regular monster and the set percent): a boss too close to that in size
    // is left to the rule above.
    const told = bySize && auto && ref && world.ref && world.mobs.length ? all : [];
    const sized = told.filter((m) => m.w * FIT >= world.ref.w * grow && m.h * FIT >= world.ref.h * grow);
    const fitting = things.filter((b) => sized.some((m) => b.rw >= m.w * k * FIT && b.rh >= m.h * k * FIT));
    const last = memory.fit;
    const same = last && fitting.find((b) => overlap(b, last));
    const fit = same ?? fitting[0];
    memory.fit = fit ? { x: fit.x, y: fit.y, w: fit.w, h: fit.h, run: same ? last.run + 1 : 1 } : null;
    if (fit && memory.fit.run >= FIT_FRAMES && !big.includes(fit)) big.push(fit);
    // Much of the picture changed, or several "giants" appeared in the same
    // instant: the camera moved or the map changed. Start over quickly.
    if (moving > n * 0.4 || big.length >= 3) {
      memory.fit = null;
      for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * 0.5;
      return answer([], [t("המסך זז, לומד את הרקע מחדש")]);
    }
    // The background follows slow changes; things in front of it barely affect it.
    for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * (mask[i] ? 0.003 : 0.05);

    for (const b of things) {
      memory.sizes.push([b.rw, b.rh]);
      for (const m of world?.mobs ?? []) {
        const sw = b.rw / m.w, sh = b.rh / m.h;
        if (Math.min(sw, sh) / Math.max(sw, sh) >= 0.8 && sw + sh >= 1 && sw + sh <= 10) memory.votes.push((sw + sh) / 2);
      }
    }
    if (memory.sizes.length > 400) memory.sizes.splice(0, memory.sizes.length - 400);
    if (memory.votes.length > 600) memory.votes.splice(0, memory.votes.length - 600);

    // Which regular monsters stand in the things, by picture. A thing of a
    // monster's size with no monster in it, again and again, says that the
    // pictures do not fit this screen (the game is drawn at another size, say).
    const rest = things.filter((b) => !sureBoxes.some((box) => overlap(scale(b), box))); // the boss itself is not asked about
    cost.ask = clock.now();
    const asked = askThings(frame, at, rest, f, world, memory, now, made);
    cost.ask = clock.now() - cost.ask;
    memory.pic.known += asked.fresh;
    memory.pic.tried += asked.missed;
    const explained = (b) => { const box = { x: at.x + b.x * f, y: at.y + b.y * f, w: b.w * f, h: b.h * f }; return memory.mobs.some((m) => overlap(m, box)); };

    // How big is the game drawn? Measured on the first monsters that were recognised; when none is, all sizes are tried.
    if (things.length) memory.pic.busy += 1;
    const lost = !memory.pic.settled && memory.pic.busy >= 10 && (!memory.mobs.length || memory.pic.odd >= 2) && !sure.length;
    if (!memory.pic.settled) {
      cost.size = clock.now();
      const note = (got) => { if (got) wantScale ??= noteSize(got, made, memory); };
      if (memory.pic.work) { // a measurement under way, on the frame it began with
        for (const until = clock.now() + FIT_MS; clock.now() < until;) {
          const { done, value } = memory.pic.work.next();
          if (!done) continue;
          memory.pic.work = null;
          if (memory.pic.short) { // it can only confirm the size the pictures have; anything else is for the long way to find out
            if (value?.off <= LIKE && Math.abs(value.size / made - 1) < 0.025) note(value);
            else memory.pic.quick = 0;
            break;
          }
          if (!value || value.off > LIKE) memory.pic.odd += 1; // it only looked like that monster
          note(value);
          break;
        }
      } else if (memory.mobs.length && now >= memory.pic.again && (memory.pic.odd < 2 || memory.pic.probes % 2)) {
        // The short way: one in full view that fits well just now, in the very pose it was recognised in, at sizes near that. It takes
        // a moment. When there is none for a while, or it does not work out: any of them, in all its poses.
        const best = memory.pic.quick > 0 ? memory.mobs.filter((m) => m.time === now && m.off <= LIKE && m.share >= PLAIN).sort((a, b) => a.off - b.off)[0] : null;
        const wait = memory.pic.quick > 0 && !best && memory.pic.patience-- > 0; // none fits well at this moment; in the next one, perhaps
        if (!wait) {
          const mob = best ?? memory.mobs[memory.pic.probes % memory.mobs.length], frames = framesOf(world, { id: mob.kind });
          const seen = kindsOf(world).find((kind) => kind.id === mob.kind)?.sprites[mob.which];
          const same = best ? frames.filter((one) => one.pose === seen?.pose).map(({ image }) => ({ image, flip: Boolean(seen.flip) })) : [];
          memory.pic.short = same.length > 0;
          memory.pic.probes += 1;
          memory.pic.again = now + (memory.pic.probes > 20 ? FIT_REST : 400); // another one a little later, in another pose
          // One size fitted best so far, and the pictures have another: every other time, it is tried first.
          const top = memory.pic.sizes.reduce((a, b) => (!a || b.off < a.off ? b : a), null), hint = top ? top.size / made : 1;
          const [from, to] = Math.abs(hint - 1) >= 0.025 && memory.pic.probes % 2 ? [hint * 0.94, hint * 1.06] : [0.75, 1.45];
          if (memory.pic.short) memory.pic.work = measuring(frame, { ...mob }, same, 0.86, 1.17, memory);
          else if (frames.length) memory.pic.work = measuring(frame, { ...mob }, bothWays(frames.slice(0, 5)), from, to, memory);
        }
      } else if (lost) {
        note(seekSize(frame, world, memory, now, auto));
        if (memory.pic.probes % 2 === 0) memory.pic.probes += now >= memory.pic.again ? 1 : 0; // in turns with the above
      }
      cost.size = clock.now() - cost.size;
    }

    const px = (r) => `${Math.round(r.w)}×${Math.round(r.h)}`;
    const more = [];
    if (lost) more.push(t("בודק באיזה גודל המשחק מוצג על המסך"));
    if (bySize) {
      const source = !ref ? "" : known && (!learned || (known.w >= learned.w && known.h >= learned.h)) ? t`לפי המפלצות של המפה (${world.refName})`
        : known ? t("לפי המפה ולפי מה שנראה על המסך") : t("לפי מה שנראה על המסך");
      const bossNote = told.filter((m) => !watched.includes(m)).map((m) => (sized.includes(m)
        ? t`. הבוס ${m.name ?? ""} נספר מגודל ${px({ w: m.w * k * FIT, h: m.h * k * FIT })}`
        : t`. הבוס ${m.name ?? ""} קרוב בגודלו למפלצות הרגילות, ולכן נספר רק כשהוא גדול מהרגיל באחוז שנקבע`)).join("")
        || (ref && blind.length && world.mobs?.length && !auto ? t(". הבוס של המפה ייספר לפי גודלו כשיתברר בכמה המשחק מוגדל על המסך") : "");
      more.push(ref ? (auto ? t`המשחק מוגדל פי ${auto.toFixed(1)} על המסך. ` : "") + t`לפי גודל: גודל רגיל ${px(ref)} פיקסלים, ${source}. נספר מ-${px({ w: ref.w * grow, h: ref.h * grow })}${bossNote}`
        : t`לומד מה הגודל הרגיל (${memory.sizes.length}/${LEARN}). עד אז לא נספר דבר לפי גודל`);
    }
    return answer(big.map(scale), more, {
      marks: rest.filter((b) => !big.includes(b) && !explained(b)).map(scale),
      players: people.length,
      playerBoxes: people.map((tag) => scale(tag.boxes.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)))), // the body: the biggest thing over the name
      tags: people.map(({ x, y, w, h }) => ({ x, y, w, h })), // where each name is written, in the order of playerBoxes
      unit,
      ref,
      gameScale: auto,
      wantScale,
    });
  },
  key: (det, value) => value,
};
TYPES.template.counts = true;

let serial = 0;
export function newDetector(type) {
  serial += 1;
  return {
    id: `${Date.now().toString(36)}-${serial}`,
    type,
    name: `${TYPES[type].label} ${serial}`,
    region: { x: 0, y: 0, w: 1, h: 1 }, // share of the frame, 0..1
    ...structuredClone(TYPES[type].defaults),
  };
}

/**
 * Turns noisy per-frame readings into counted events.
 * A reading counts only after it repeats `stableFrames` times in a row, so a
 * one-frame flicker is ignored. `count` is the sum of all increases since the
 * start; the first stable reading is the baseline and counts nothing, unless
 * the tracker is told what to start `from`.
 */
export class Tracker {
  constructor(stableFrames = 2, from = null) {
    this.stableFrames = stableFrames;
    this.stable = from;
    this.candidate = null;
    this.seen = 0;
    this.count = 0;
  }

  /** Returns { from, to, added } when the stable reading changes, else null. */
  push(key) {
    if (key === this.candidate) this.seen += 1;
    else [this.candidate, this.seen] = [key, 1];
    if (this.seen < this.stableFrames || key === this.stable) return null;
    const from = this.stable;
    this.stable = key;
    if (from === null) return null;
    const added = Math.max(0, key - from);
    this.count += added;
    return { from, to: key, added };
  }
}
