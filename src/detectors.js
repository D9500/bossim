// Detector types and the counting rules. No DOM.
// A detector looks at one region of the frame and returns one number.
// To teach the system something new, add a type here: nothing else changes.
import { changeRatio, colorRatio, dilate, findBlobs, findMatches, hasNameTag, shrink, toGray } from "./vision.js";
import { t } from "./i18n.js";

const LEARN = 40; // moving things to see before "usual size" is known, and before anything is counted
const FIT = 0.85; // a thing at least this share of a known boss's size, in width and in height, is taken for that boss
const FIT_FRAMES = 8; // …once it has stayed that big for this many checks in a row (1.6 seconds at 5 checks a second)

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

/**
 * Outlier: counts moving things that are bigger than the regular ones by
 * `percent` or more, in both width and height (two regular ones side by side
 * are wide, not tall, so they do not count).
 * It learns the still background and treats what differs from it as "things".
 * "Regular" is the bigger of two references:
 *  - the largest regular monster of the current map, when the map is known
 *    (`world.ref`, in game pixels; see mapinfo.js), multiplied by how much
 *    the game is enlarged on screen (see gameScale), and
 *  - the size that 90% of the things seen here stay under (this covers the
 *    player's own character, which no monster list knows about).
 * Nothing is counted before the second one is known: the map data alone,
 * with the wrong enlargement, would call every regular monster a giant.
 * Everything seen goes into "what is seen", giants too, so a wrong start heals
 * itself within seconds instead of alarming forever.
 * Players (anything with a name tag under it, the user's own character too)
 * are left out of all of this: they are neither giants nor "regular". Their
 * number is reported as `players`.
 * A boss the map is known to have (`world.bosses`) is counted by its own size
 * as well, whatever was seen on screen before it: see FIT in the code.
 */
TYPES.outlier = {
  label: t("חריג גודל"),
  about: t("סופר כל דבר זז שגדול מהמפלצות הרגילות במפה באחוז שנקבע"),
  unit: "",
  counts: true,
  countLabel: t("חריגים שנספרו"),
  stableFrames: 3,
  defaults: { percent: 20, scale: 1, hold: 8, sound: true, ignorePlayers: true, playerSound: true },
  run(det, img, memory, now = Date.now(), world = null) {
    const full = toGray(img);
    const f = Math.max(1, Math.ceil(Math.max(full.w, full.h) / 320)); // work on a small copy: faster, less noise
    const g = shrink(full, f);
    const n = g.data.length;
    const held = () => (now - (memory.lastSeen ?? -Infinity) < det.hold * 1000 ? memory.held : 0);
    if (!memory.bg || memory.bg.length !== n) {
      Object.assign(memory, { bg: Float32Array.from(g.data), sizes: [], votes: [], lastSeen: undefined, held: 0, fit: null });
      return { value: 0, boxes: [], info: t("לומד את הרקע") };
    }
    const bg = memory.bg;
    const mask = new Uint8Array(n);
    let moving = 0;
    for (let i = 0; i < n; i++) if (Math.abs(g.data[i] - bg[i]) > 28) { mask[i] = 1; moving++; }
    const blobs = moving > n * 0.4 ? [] : findBlobs(dilate(mask, g.w, g.h), g.w, g.h, Math.max(6, n * 0.0004));
    // Real size in frame pixels: the join step grew every side by one small pixel.
    for (const b of blobs) Object.assign(b, { rw: Math.max(1, b.w - 2) * f, rh: Math.max(1, b.h - 2) * f });
    const unit = (memory.scale ?? 1) * (det.scale ?? 1);
    // The tag hangs a few pixels under the feet and, on a dark map, only its
    // letters stand out, so it is often a separate little thing: look below too.
    const withTagSpace = (b) => {
      const under = Math.max(24 * unit, b.h * f * 0.35), side = 6 * unit;
      return { x: b.x * f - side, y: b.y * f, w: b.w * f + 2 * side, h: b.h * f + under };
    };
    const tagged = det.ignorePlayers === false ? [] : blobs.filter((b) => hasNameTag(img, withTagSpace(b), unit));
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
    const big = ref ? things.filter((b) => b.rw >= ref.w * grow && b.rh >= ref.h * grow) : [];
    // A boss this map is known to have: its size is known, so what was seen
    // on screen must not hide it. Regular monsters walk side by side all the
    // time, and those pairs raise the "seen" width above a boss that is less
    // than twice as wide; the rule above then never counts the boss on its
    // own. So a thing that fits a boss in width and in height counts too.
    // A pair is as wide, but not as tall. A monster hopping over another, or
    // numbers floating above a pair, are that tall only for a moment: the
    // thing has to stay that big for FIT_FRAMES checks in a row. And the
    // enlargement must be known from the screen: with a wrong one, every
    // regular monster would fit.
    // This never counts anything smaller than the map's own bar (its largest
    // regular monster and the set percent): a boss too close to that in size
    // is left to the rule above.
    const told = auto && ref && world.ref ? world.bosses ?? [] : [];
    const bosses = told.filter((m) => m.w * FIT >= world.ref.w * grow && m.h * FIT >= world.ref.h * grow);
    const fitting = things.filter((b) => bosses.some((m) => b.rw >= m.w * k * FIT && b.rh >= m.h * k * FIT));
    const last = memory.fit;
    const same = last && fitting.find((b) => b.x < last.x + last.w && last.x < b.x + b.w && b.y < last.y + last.h && last.y < b.y + b.h);
    const fit = same ?? fitting[0];
    memory.fit = fit ? { x: fit.x, y: fit.y, w: fit.w, h: fit.h, run: same ? last.run + 1 : 1 } : null;
    if (fit && memory.fit.run >= FIT_FRAMES && !big.includes(fit)) big.push(fit);
    // Much of the picture changed, or several "giants" appeared in the same
    // instant: the camera moved or the map changed. Start over quickly.
    if (moving > n * 0.4 || big.length >= 3) {
      memory.fit = null;
      for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * 0.5;
      return { value: held(), boxes: [], info: t("המסך זז, לומד את הרקע מחדש") };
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
    if (big.length) {
      memory.held = Math.max(big.length, held());
      memory.lastSeen = now;
    }
    const scale = (b) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f });
    const px = (r) => `${Math.round(r.w)}×${Math.round(r.h)}`;
    const source = !ref ? "" : known && (!learned || (known.w >= learned.w && known.h >= learned.h)) ? t`לפי המפלצות של המפה (${world.refName})`
      : known ? t("לפי המפה ולפי מה שנראה על המסך") : t("לפי מה שנראה על המסך");
    const bossNote = told.map((m) => (bosses.includes(m)
      ? t`. הבוס ${m.name ?? ""} נספר מגודל ${px({ w: m.w * k * FIT, h: m.h * k * FIT })}`
      : t`. הבוס ${m.name ?? ""} קרוב בגודלו למפלצות הרגילות, ולכן נספר רק כשהוא גדול מהרגיל באחוז שנקבע`)).join("")
      || (ref && world?.bosses?.length && !auto ? t(". הבוס של המפה ייספר לפי גודלו כשיתברר בכמה המשחק מוגדל על המסך") : "");
    return {
      value: held(), // stays for `hold` seconds, so one that stops moving is not counted twice
      boxes: big.map(scale),
      marks: things.filter((b) => !big.includes(b)).map(scale),
      players: tagged.length,
      playerBoxes: tagged.map(scale),
      ref,
      gameScale: auto,
      info: ref ? (auto ? t`המשחק מוגדל פי ${auto.toFixed(1)} על המסך. ` : "") + t`גודל רגיל: ${px(ref)} פיקסלים, ${source}. חריג מ-${px({ w: ref.w * grow, h: ref.h * grow })}${bossNote}`
        : t`לומד מה הגודל הרגיל (${memory.sizes.length}/${LEARN}). עד אז לא נספר דבר`,
    };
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
 * start; the first stable reading is the baseline and counts nothing.
 */
export class Tracker {
  constructor(stableFrames = 2) {
    this.stableFrames = stableFrames;
    this.stable = null;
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
