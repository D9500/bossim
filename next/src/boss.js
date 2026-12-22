// Finding the map's boss on the shared picture, by its own pictures. This is
// what the alert goes by, and it depends on nothing else: not on the marked
// area, not on what moves where, not on who is a player. No DOM.
//
// Four looks, one after the other, until one of them finds it:
//   near    around the place where it was seen a moment ago; there a smaller
//           part of it is enough, as something may stand in front of it
//   moving  where something big moves, more closely than the whole picture
//   sweep   all over the picture, a few of the boss's pictures in every check
//   crowd   under the players and numbers that cover it: little of it shows,
//           and never the same part for long, so a few glimpses at one place
//           have to agree
import { findAny, findSprite, flipImage, makeSprite, ruledRows } from "./vision.js";

const clock = globalThis.performance ?? Date;
const NEAR = { need: 0.45, quick: 0.45, max: 1 };
const FIRST = { need: 0.55, max: 1 }; // of the regular monsters that live with any boss of the game, the one most like it gets 0.49 (Axe Stump, for Stumpy)
const NEAR_MS = 3000; // for this long after a sighting the boss is looked for around the same place first
const TWICE_MS = 2000; // it counts once it was found twice within this long: one sighting could be a fluke
const MOVING_MS = 4, SWEEP_MS = 8; // how long one check may spend on each of these looks

// In a crowd. On the real cave nothing but the boss came above 0.34 in the
// pictures measured, yet with 0.37 a heap of regular monsters there made a false
// alert about every 15 minutes (2026-12-20). With 0.40 a boss under four players
// is still caught (5 of 5 drawn fights); with 0.43 it is not (3 of 5).
const GLIMPSE = 0.40;
const KIN_GAP = 0.04; // …and it has to be this much better than what the map's regular monsters get for the boss's pictures
const KIN = { need: 0.55, max: 3, places: 8 }; // a regular monster in the place of a glimpse: it is covered up, and what is left has to do
const AGREE = { times: 3, within: 15000, over: 0.33, sum: 0.2 }; // glimpses that make a sighting: three good ones, or more of the poor ones
const KIN_MS = 14; // how long one check may spend on learning how like the boss the regular monsters are
const SLOW = 150; // a computer that needs more milliseconds than this for a look into a crowd takes every other one

/** A monster's frames at their own size, as they were loaded. */
export const framesOf = (world, m) => world?.looks?.[m.id]?.images ?? [];
/** The map's regular monsters that have pictures to go by: [{ id, name, w, h, sprites }]. */
export const kindsOf = (world) => (world?.mobs ?? []).map((m) => ({ ...m, name: m.name ?? "", sprites: world.looks?.[m.id]?.sprites ?? [] })).filter((kind) => kind.sprites.length);

/** Where a sprite may begin so that most of it lies in the box `b`. */
const inside = (b) => (s) => ({ x0: b.x - s.w * 0.4, x1: b.x + b.w - s.w * 0.6, y0: b.y - s.h * 0.4, y1: b.y + b.h - s.h * 0.6 });

/** Around the last sighting, with every picture, the one that fitted last first. */
function near(frame, sprites, at) {
  const middle = at.x + at.w / 2, feet = at.y + at.h; // the feet stay put while the picture changes size
  let best = null;
  for (let n = 0; n < sprites.length && !(best?.hit.score >= 0.8); n++) {
    const which = (at.which + n) % sprites.length, s = sprites[which];
    const x = middle - s.w / 2, y = feet - s.h;
    const hit = findSprite(frame, s, { area: { x0: x - 56, y0: y - 56, x1: x + 56, y1: y + 56 }, ...NEAR })[0];
    if (hit && (!best || hit.score > best.hit.score)) best = { hit, which };
  }
  return best;
}

/** Tries the pictures one after the other, for `ms` milliseconds but at least `least` of them, and goes on next time from where it stopped. */
function inTurn(sprites, state, turn, least, ms, look) {
  const until = clock.now() + ms;
  for (let tried = 0; tried < sprites.length && (tried < least || clock.now() < until); tried++) {
    const which = state[turn] = ((state[turn] ?? -1) + 1) % sprites.length;
    const hit = look(sprites[which]);
    if (hit) return { hit, which };
  }
  return null;
}

function moving(frame, sprites, state, busy) {
  const spots = busy.filter((b) => b.w >= sprites[0].w * 0.5 && b.h >= sprites[0].h * 0.6).slice(0, 2);
  return spots.length ? inTurn(sprites, state, "spot", 1, MOVING_MS, (s) => {
    for (const b of spots) { const [hit] = findSprite(frame, s, { area: inside(b)(s), ...FIRST, quick: 0.5 }); if (hit) return hit; }
    return null;
  }) : null;
}

function sweep(frame, sprites, state) {
  state.sweeps = (state.sweeps ?? 0) + 1;
  const top = state.sweeps % 3 === 0; // now and then: is its lower half behind something?
  return inTurn(sprites, state, "next", 2, SWEEP_MS, (s) => findSprite(frame, s, { ...FIRST, top })[0]);
}

/**
 * How much like the boss the map's regular monsters are: the best score any of
 * them gets for one of the boss's pictures, each standing alone. It stops
 * after every try, so that it can be spread over a few checks.
 */
function* kinScore(world, boss) {
  const ready = framesOf(world, boss).slice(0, 8).flatMap(({ image }) => [image, flipImage(image)]).map((image) => makeSprite(image)).filter(Boolean);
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
      for (const sprite of ready) {
        best = Math.max(best, findAny({ width: w, height: h, data }, [sprite], { area: () => ({ x0: 0, y0: 0, x1: w, y1: h }), need: 0.2 })?.hit.score ?? 0);
        yield;
      }
    }
  }
  return best;
}

/** The score a glimpse of this boss needs on this map; null while that is being worked out. */
function glimpseBar(world, boss, memory) {
  const bars = (memory.kinBars ??= new Map()), name = `${world.mapId ?? ""}:${boss.id}`;
  if (!bars.has(name)) bars.set(name, { bar: null, work: kinScore(world, boss) });
  const known = bars.get(name);
  for (const until = clock.now() + KIN_MS; known.bar === null && clock.now() < until;) {
    const { done, value } = known.work.next();
    if (done) known.bar = Math.max(GLIMPSE, value + KIN_GAP);
  }
  return known.bar;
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
  if (!others.length) return hit.score;
  for (const o of others) {
    for (let y = Math.max(0, o.y); y < Math.min(h, o.y + o.h); y++) for (let x = Math.max(0, o.x); x < Math.min(w, o.x + o.w); x++) part.data.set([255, 0, 255], (y * w + x) * 4);
  }
  const x = hit.x - x0, y = hit.y - y0;
  return findAny(part, [sprite], { area: () => ({ x0: x - 3, x1: x + 3, y0: y - 3, y1: y + 3 }), need: 0.1, least: 0.1 })?.hit.score ?? 0;
}

/**
 * Under a crowd. Returns the newest glimpse once enough of them agree on a place (AGREE), or null.
 * What is glimpsed twice in exactly the same way is a
 * part of the scenery: that place is left alone.
 */
function crowd(frame, world, boss, sprites, state, memory, now) {
  const bar = glimpseBar(world, boss, memory);
  // Before the size is known, so little of a picture tells nothing. And a boss too much like the others is left to a good look.
  if (bar === null || bar >= FIRST.need || !memory.size?.settled) return null;
  state.glimpses = (state.glimpses ?? []).filter((g) => now - g.time < AGREE.within);
  state.scenery = (state.scenery ?? []).filter((g) => now - g.time < 60000);
  if (state.rest) { state.rest = false; return null; }
  const began = clock.now(), last = state.glimpses.at(-1), fresh = last && now - last.time < NEAR_MS;
  const places = (memory.busy ?? []).filter((b) => b.w >= sprites[0].w * 0.4 && b.h >= sprites[0].h * 0.4).slice(0, 5).map(inside);
  if (fresh) places.unshift((s) => ({ x0: last.middle - s.w / 2 - 50, x1: last.middle - s.w / 2 + 50, y0: last.feet - s.h - 30, y1: last.feet - s.h + 30 }));
  // The first place, around the last glimpse or the biggest crowd, on every check. The others take turns, in every other one.
  const [first, ...others] = places;
  state.round = (state.round ?? 0) + 1;
  let got = first ? findAny(frame, sprites, { area: first, need: bar }) : null;
  if (!got && others.length && state.round % 2) got = findAny(frame, sprites, { area: others[(state.round >> 1) % others.length], need: bar });
  // A window of the game over the cave (the buddy list, 2026-12-21) once gave three glimpses at the bar:
  // its flat panels gave 60 rows of one colour in 120, the game's bars 38, the boss at most 17 in a fight.
  const plain = got && withoutKin(frame, got.hit, sprites[got.which], world) >= bar && ruledRows(frame, got.hit) < got.hit.h * 0.25;
  state.rest = clock.now() - began > SLOW && !state.glimpses.length;
  if (!plain) return null;
  const { hit, which } = got;
  const one = { middle: hit.x + hit.w / 2, feet: hit.y + hit.h, score: hit.score, which, time: now };
  const close = (g, room) => Math.abs(g.middle - one.middle) < room && Math.abs(g.feet - one.feet) < room;
  if (state.glimpses.some((g) => g.which === which && close(g, 2) && Math.abs(g.score - one.score) < 0.012)) state.scenery.push(one);
  if (state.scenery.some((g) => close(g, 12))) {
    state.glimpses = state.glimpses.filter((g) => !close(g, 12));
    return null;
  }
  state.glimpses.push(one);
  const agree = state.glimpses.filter((g) => close(g, Math.min(200, 60 + (now - g.time) * 0.03))); // it walks on meanwhile
  return agree.length >= AGREE.times && agree.reduce((sum, g) => sum + g.score - AGREE.over, 0) >= AGREE.sum ? { hit, which, sure: true } : null;
}

/**
 * Looks for the map's bosses anywhere in `frame`, the whole shared picture.
 * `world.looks[id].sprites` are the pictures, ready for findSprite (see
 * looks.js); `memory.busy` are the places where something moves, the biggest
 * first (see things.js).
 * Returns { found, watched }. `found`: the bosses seen in this check, each
 * { id, name, x, y, w, h, share, off, which, how, score }, `how` the look that
 * found it (near, moving, sweep or crowd); `sure` from the second
 * sighting within TWICE_MS, or when enough glimpses agree. `watched`: the
 * bosses that have pictures to go by.
 */
export function seekBosses(frame, world, memory, now) {
  const found = [], watched = [];
  memory.boss ??= {};
  for (const boss of world?.bosses ?? []) {
    const sprites = world.looks?.[boss.id]?.sprites;
    if (!sprites?.length) continue;
    watched.push(boss);
    const state = (memory.boss[boss.id] ??= { at: null, seen: [] });
    const looks = { near: () => (state.at && now - state.at.time < NEAR_MS ? near(frame, sprites, state.at) : null), moving: () => moving(frame, sprites, state, memory.busy ?? []), sweep: () => sweep(frame, sprites, state), crowd: () => crowd(frame, world, boss, sprites, state, memory, now) };
    let got = null, how = null;
    for (const [name, look] of Object.entries(looks)) if ((got = look())) { how = name; break; }
    state.seen = state.seen.filter((time) => now - time < TWICE_MS);
    if (!got) continue;
    const { x, y, w, h, share, off } = got.hit, { which } = got;
    state.at = { x, y, w, h, which, time: now };
    state.seen.push(now);
    found.push({ id: boss.id, name: boss.name ?? "", x, y, w, h, share, off, which, how, score: got.hit.score, sure: Boolean(got.sure) || state.seen.length >= 2 });
  }
  return { found, watched };
}
