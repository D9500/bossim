// How big the game is drawn on the shared screen. The monsters' pictures only
// fit at the right size, and a regular monster drawn twice as big may pass for
// its big kin. So one monster after another is measured against its own
// pictures, until two measurements agree. No DOM.
import { findSprite, flipImage, makeSprite, resizeImage } from "./vision.js";
import { framesOf } from "./boss.js";

const clock = globalThis.performance ?? Date;
const FIT_MS = 14; // how long one check may spend on measuring
const KIN_MS = 45; // …and on telling a boss from a regular monster drawn as big: an alert waits for it
const AGAIN = 400; // milliseconds between two measurements: the monsters are in another pose by then
const REST = 10000; // …and the pause after all sizes were tried in vain
const LIKE = 18; // a size is believed only from a frame whose colours are this near to what is there: at the right size 3 to 18 were measured, at a wrong one 21 and more
const PLAIN = 0.85; // of a monster in full view at least this much fits
const KIN_AGAIN = 3000; // a boss not seen for this long is compared with its kin once more
const SIZES = Array.from({ length: 54 }, (_, i) => 0.4 * 1.04 ** i); // the enlargements tried, 0.4 to 3.2: one of them is within 2% of any

/** What is known about the size while the pictures are prepared for `made`. */
export const newSize = (made) => ({ made, settled: false, sizes: [], odd: 0, quick: null, search: null, again: 0, rest: 0, kept: new Map() });

/** A monster's frame at `size` times its own size, ready for findSprite, or null when that is too small to go by. Kept, as the same ones are asked for again. */
function sized({ image, flip }, size, { kept }) {
  if (!kept.has(image)) kept.set(image, {});
  const made = kept.get(image), key = `${size.toFixed(3)}:${flip}`;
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
 * checks.
 */
function* measuring(frame, hit, ones, from, to, state) {
  const middle = hit.x + hit.w / 2, feet = hit.y + hit.h, room = hit.h * 0.35;
  const look = (one, size) => {
    const sprite = sized(one, size, state);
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

/**
 * When the pictures as they were prepared do not fit what is there: the map's
 * regular monsters (on a map without any, its bosses) are looked for at one
 * size after the other, the likeliest first. Returns what was measured on a
 * monster that was found, or null after all sizes were tried.
 */
function* trying(world, state) {
  const regular = (world?.mobs ?? []).some((m) => framesOf(world, m).length);
  const ones = bothWays((regular ? world.mobs : world?.bosses ?? []).slice(0, 3).flatMap((m) => framesOf(world, m).slice(0, 3)));
  const off = (size) => Math.abs(Math.log(size / (state.from ?? state.made)));
  for (const size of [...SIZES].sort((a, b) => off(a) - off(b))) {
    for (const one of ones) {
      const sprite = sized(one, size, state), { frame } = state; // always the newest picture
      const hit = sprite && findSprite(frame, sprite, { need: regular ? 0.65 : 0.8, max: 1, places: 3 })[0];
      yield;
      const got = hit && (yield* measuring(frame, hit, [one], 0.75, 1.45, state)); // about this size; which one exactly?
      if (!got || got.off > LIKE) continue;
      return got;
    }
  }
  return null;
}

/**
 * Takes note of a measured size. Once two of the last few agree on the one the
 * pictures were prepared for, the size is settled. When they agree on another,
 * that is returned, for the pictures to be prepared again. A pair that fits
 * clearly worse than another one measured here is no proof: on a screen twice
 * as big, a small monster fits somewhere inside a big one, more or less.
 */
function note({ size, off }, state) {
  const { sizes, made } = state;
  if (off > LIKE) return null;
  const other = sizes.find((o) => Math.abs(o.size / size - 1) < 0.02);
  sizes.push({ size, off });
  if (sizes.length > 6) sizes.splice(sizes.findIndex((o) => o.off === Math.max(...sizes.map((one) => one.off))), 1); // the worst one goes
  if (!other) return null;
  const agreed = (other.size + size) / 2, best = Math.min(other.off, off);
  if (sizes.some((o) => o.off < best * 0.7 && Math.abs(o.size / agreed - 1) >= 0.03)) return null;
  if (Math.abs(agreed / made - 1) < 0.025) {
    state.settled = true;
    state.kept.clear(); // not needed any more
    return null;
  }
  return Math.abs(agreed - 1) < 0.015 ? 1 : Math.round(agreed * 1000) / 1000;
}

/** Goes on with the measurement state[name] for a moment: undefined while it is under way, then what came out of it. */
function goOn(state, name) {
  for (const until = clock.now() + FIT_MS; clock.now() < until;) {
    const { done, value } = state[name].next();
    if (!done) continue;
    state[name] = null;
    return value;
  }
}

/**
 * One check's worth of measuring, until the size is settled. Two ways:
 *   quick   a regular monster that was just recognised (`mobs`) is measured in
 *           the very pose it was recognised in. It takes a moment, and can
 *           only confirm the size the pictures have. It has to be in full
 *           view, and all there is of the thing (`things`) it was found in: in
 *           a monster drawn twice as big, a part may look like a whole one
 *   search  while nothing is recognised, or when what was recognised did not
 *           fit, twice: all sizes are tried, from the best one known on
 * Returns the size the pictures should be prepared for instead, or null.
 */
export function learnSize(frame, world, mobs, things, state, now) {
  if (state.settled) return null;
  const fills = (m) => things.some((b) => Math.min(m.x + m.w, b.x + b.w) - Math.max(m.x, b.x) > m.w * 0.7 && Math.min(m.y + m.h, b.y + b.h) - Math.max(m.y, b.y) > m.h * 0.7 && b.w <= m.w * 1.5 && b.h <= m.h * 1.5);
  const plain = mobs.filter((m) => m.time === now && m.off <= LIKE && m.share >= PLAIN && fills(m)).sort((a, b) => a.off - b.off);
  if (!state.quick && plain.length && state.odd < 2) {
    if (now < state.again) return null;
    const [mob] = plain, { pose, flip } = world.looks[mob.kind].sprites[mob.which];
    const ones = framesOf(world, { id: mob.kind }).filter((one) => one.pose === pose).map(({ image }) => ({ image, flip: Boolean(flip) }));
    if (ones.length) state.quick = measuring(frame, { ...mob }, ones, 0.86, 1.17, state);
  }
  if (state.quick) {
    const got = goOn(state, "quick");
    if (got === undefined) return null;
    const good = got && got.off <= LIKE && Math.abs(got.size / state.made - 1) < 0.025;
    state.odd = good ? 0 : state.odd + 1; // not good: it only looked like that monster
    state.again = now + AGAIN;
    return good ? note(got, state) : null;
  }
  if (now < state.rest) return null;
  state.frame = frame;
  if (!state.search) {
    state.from = state.sizes.reduce((a, b) => (!a || b.off < a.off ? b : a), null)?.size;
    state.search = trying(world, state);
  }
  const got = goOn(state, "search");
  if (got === undefined) return null;
  state.odd = 0;
  state.rest = now + (got ? AGAIN : REST);
  return got ? note(got, state) : null;
}

/**
 * A boss and its small kin are often drawn alike, and on a screen where the
 * game is drawn twice as big, a regular monster is as big as a boss, and
 * passes for one. So until the size is settled, what looks like a boss is
 * measured against its own picture. When that fits well it is the boss: of the
 * regular monsters that live with any boss of the game, drawn at any size, none
 * came nearer to it than 25. Otherwise (something may be in front of it) it is
 * compared with the regular monsters as well, drawn that big.
 * Returns { boss, best }: whether the boss is the nearer one, and what was
 * measured on the nearer one.
 */
function* comparing(frame, hit, world, state) {
  const sprite = world.looks[hit.id].sprites[hit.which];
  const own = framesOf(world, hit).filter((f) => f.pose === sprite.pose).map(({ image }) => ({ image, flip: sprite.flip }));
  const as = own.length ? yield* measuring(frame, hit, own, 0.8, 1.35, state) : null;
  if (as?.off <= LIKE) return { boss: true, best: as };
  const kin = bothWays((world?.mobs ?? []).slice(0, 4).flatMap((m) => framesOf(world, m).slice(0, 5)));
  const other = kin.length ? yield* measuring(frame, hit, kin, 0.8, 1.45, state) : null;
  const boss = !other || !own.length || (as ? as.off <= other.off : false);
  return { boss, best: boss ? as : other };
}

/** Whether what was found as a boss (see seekBosses) is one, and not a regular monster drawn as big: { boss, want }, `want` as learnSize returns it. */
export function tellBoss(frame, hit, world, state, now) {
  if (state.settled) return { boss: true, want: null };
  if (hit.off <= LIKE && hit.share >= PLAIN) return { boss: true, want: null }; // plainly the boss, see above
  const all = (state.kin ??= {});
  if (!all[hit.id] || now - all[hit.id].last > KIN_AGAIN) all[hit.id] = { boss: false, work: comparing(frame, hit, world, state) }; // once for every appearance
  const kin = all[hit.id];
  kin.last = now;
  for (const until = clock.now() + KIN_MS; kin.work && clock.now() < until;) {
    const { done, value } = kin.work.next();
    if (!done) continue;
    kin.work = null;
    kin.boss = value.boss;
    if (!value.boss && !(value.best?.off <= LIKE)) delete all[hit.id]; // neither of them near: the pictures do not fit yet. Nothing is decided, and it is asked again
    return { boss: kin.boss, want: value.best ? note(value.best, state) : null };
  }
  return { boss: kin.boss, want: null };
}
