// Detector types and the counting rules. No DOM.
// A detector looks at one region of the frame and returns one number.
// To teach the system something new, add a type here: nothing else changes.
import { changeRatio, colorRatio, dilate, findBlobs, findMatches, shrink, toGray } from "./vision.js";

const LEARN = 15; // moving things to see before "usual size" is known
const median = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];

export const TYPES = {
  template: {
    label: "ספירת תבנית",
    about: "סופר כמה פעמים דוגמה שסימנת מופיעה באזור",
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
    label: "אחוז צבע",
    about: "מודד איזה חלק מהאזור בצבע שבחרת (למשל מד חיים)",
    unit: "%",
    defaults: { color: [255, 0, 0], tolerance: 40, trigger: 50 },
    run(det, img) {
      return { value: Math.round(colorRatio(img, det.color, det.tolerance) * 100), boxes: [] };
    },
    key: (det, value) => (value >= det.trigger ? 1 : 0),
  },
  change: {
    label: "שינוי",
    about: "מודד כמה מהאזור השתנה מאז הבדיקה הקודמת",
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

/**
 * Outlier: counts moving things that are much bigger than the usual ones.
 * It learns the still background, treats what differs from it as "things",
 * learns their usual size, and reports the ones at least `ratio` times bigger.
 */
TYPES.outlier = {
  label: "חריג גודל",
  about: "סופר כל דבר זז שגדול בהרבה מהרגיל באזור (למשל מפלצת ענקית)",
  unit: "",
  counts: true,
  countLabel: "חריגים שנספרו",
  stableFrames: 3,
  defaults: { ratio: 3, hold: 8, sound: true },
  run(det, img, memory, now = Date.now()) {
    const full = toGray(img);
    const f = Math.max(1, Math.ceil(Math.max(full.w, full.h) / 320)); // work on a small copy: faster, less noise
    const g = shrink(full, f);
    const n = g.data.length;
    const held = () => (now - (memory.lastSeen ?? -Infinity) < det.hold * 1000 ? memory.held : 0);
    if (!memory.bg || memory.bg.length !== n) {
      Object.assign(memory, { bg: Float32Array.from(g.data), sizes: [], lastSeen: undefined, held: 0 });
      return { value: 0, boxes: [], info: "לומד את הרקע" };
    }
    const bg = memory.bg;
    const mask = new Uint8Array(n);
    let moving = 0;
    for (let i = 0; i < n; i++) if (Math.abs(g.data[i] - bg[i]) > 28) { mask[i] = 1; moving++; }
    const blobs = moving > n * 0.4 ? [] : findBlobs(dilate(mask, g.w, g.h), g.w, g.h, Math.max(6, n * 0.0004));
    const usual = memory.sizes.length >= LEARN ? median(memory.sizes) : null;
    const big = usual ? blobs.filter((b) => b.area >= det.ratio * usual) : [];
    // Much of the picture changed, or several "giants" appeared in the same
    // instant: the camera moved or the map changed. Start over quickly.
    if (moving > n * 0.4 || big.length >= 3) {
      for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * 0.5;
      return { value: held(), boxes: [], info: "המסך זז, לומד את הרקע מחדש" };
    }
    // The background follows slow changes; things in front of it barely affect it.
    for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * (mask[i] ? 0.003 : 0.05);

    for (const b of blobs) if (!big.includes(b)) memory.sizes.push(b.area);
    if (memory.sizes.length > 400) memory.sizes.splice(0, memory.sizes.length - 400);
    if (big.length) {
      memory.held = Math.max(big.length, held());
      memory.lastSeen = now;
    }
    const scale = (b) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f });
    return {
      value: held(), // stays for `hold` seconds, so one that stops moving is not counted twice
      boxes: big.map(scale),
      marks: blobs.filter((b) => !big.includes(b)).map(scale),
      info: usual ? `גודל רגיל: כ-${Math.round(Math.sqrt(usual) * f)} פיקסלים לצד` : `לומד מה הגודל הרגיל (${memory.sizes.length}/${LEARN})`,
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
