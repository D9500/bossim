// Reads a player's name off its tag without the text reader. The game draws
// names in one small font without smoothing, so every letter is always the
// same few pixels; the letters are fitted from left to right, each where it
// explains the white pixels best. Pure: no DOM.
// The text reader (Tesseract) misread this font the same way every time
// (2026-12-21: "MNigihayami", "BlackJackT", "Youngrotato"), and two readings
// that agreed made a wrong name.
import { GLYPHS } from "./namefont-data.js";

const LETTERS = Object.entries(GLYPHS).map(([ch, [advance, left, top, width, rows]]) => {
  const xs = [], ys = [];
  rows.forEach((bits, y) => { for (let x = 0; x < width; x++) if (bits & (1 << x)) { xs.push(left + x); ys.push(top + y); } });
  return { ch, advance, xs: Int8Array.from(xs), ys: Int8Array.from(ys) };
});
const MISS = 4; // pixels of a letter that may be missing where it is tried: more, and it is not that letter

/** A pixel of a name's letters: white, with hardly any colour. */
const isInk = (data, p) => { const lo = Math.min(data[p], data[p + 1], data[p + 2]); return lo >= 150 && Math.max(data[p], data[p + 1], data[p + 2]) - lo <= 60; };

/**
 * The name in `tag` ({ x, y, w, h }: the line of letters, as nameTags finds
 * it) of an RGBA picture, or null when the letters do not fit the font well
 * (a part is behind something, or the game is drawn at another size).
 * Returns { text, sure: 100 }.
 */
export function readTagFont(img, tag, unit = 1) {
  if (Math.abs(unit - 1) > 0.05) return null; // the letters are drawn at one size only
  const { width: W, height: H, data } = img;
  // Only the box: beyond it a white cloud would be letters too. Capitals stand two rows above the small
  // letters the line was found by, and g, j, p, q, y hang three under them.
  const x0 = Math.max(0, Math.round(tag.x) - 2), x1 = Math.min(W, Math.round(tag.x + tag.w) + 3);
  const y0 = Math.max(0, Math.round(tag.y) - 3), y1 = Math.min(H, Math.round(tag.y + tag.h) + 3);
  const w = x1 - x0, h = y1 - y0;
  if (w < 6 || h < 8) return null;
  const ink = new Uint8Array(w * h);
  let all = 0, first = w, last = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!isInk(data, ((y + y0) * W + x + x0) * 4)) continue;
    ink[y * w + x] = 1;
    all += 1;
    if (x < first) first = x;
    if (x > last) last = x;
  }
  if (all < 12) return null;
  const column = new Int32Array(w + 1); // white pixels in the columns before x
  for (let x = 0; x < w; x++) { let n = 0; for (let y = 0; y < h; y++) n += ink[y * w + x]; column[x + 1] = column[x] + n; }
  const span = (a, b) => column[Math.max(0, Math.min(w, b))] - column[Math.max(0, Math.min(w, a))];

  let best = null;
  const line = Math.round(tag.y) - y0 + Math.round(tag.h); // the row under the small letters: the baseline, about
  for (let base = Math.max(9, line - 1); base <= Math.min(h, line + 1); base++) {
    const score = new Float64Array(w + 3).fill(-Infinity), from = new Int32Array(w + 3), by = new Array(w + 3);
    for (let p = Math.max(0, first - 2); p <= first + 1; p++) score[p] = -span(0, p); // white before the first letter is unexplained
    for (let p = 0; p <= last; p++) {
      if (score[p] === -Infinity) continue;
      for (const g of LETTERS) {
        const { xs, ys } = g;
        let fit = 0, inside = 0, miss = 0;
        for (let k = 0; k < xs.length; k++) {
          const x = p + xs[k], y = base + ys[k];
          if (x >= 0 && x < w && y >= 0 && y < h && ink[y * w + x]) { fit += 1; if (xs[k] >= 0) inside += 1; } else if (++miss > MISS) break; else fit -= 1;
        }
        if (miss > MISS) continue;
        for (const step of [g.advance - 1, g.advance, g.advance + 1]) {
          const q = p + step;
          if (q > w + 2 || step < 1) continue;
          // The white between the pen and the next one that the letter does not cover is a mistake too.
          const total = score[p] + fit - Math.max(0, span(p, q) - inside) - (step === g.advance ? 0 : 0.5);
          if (total > score[q]) { score[q] = total; from[q] = p; by[q] = g.ch; }
        }
      }
    }
    for (let q = last + 1; q <= Math.min(w + 2, last + 3); q++) {
      if (score[q] === -Infinity) continue;
      const total = score[q] - span(q, w);
      if (!best || total > best.total) {
        let text = "";
        for (let r = q; r > Math.max(0, first - 2) && by[r]; r = from[r]) { text = by[r] + text; if (from[r] >= r) break; }
        best = { total, text };
      }
    }
  }
  if (!best || !best.text) return null;
  // Every white pixel explained, and hardly any pixel of a letter missing or too many.
  if (best.total < all - Math.max(2, all * 0.03)) return null;
  // "I" and "l" are the same line in this font: a name begins with a capital, the rest is small.
  const text = best.text.replace(/[Il]/g, (c, i, s) => (i === 0 ? "I" : /[a-z]/.test(s[i - 1] ?? "") || /[a-z]/.test(s[i + 1] ?? "") ? "l" : c));
  return { text, sure: 100 };
}
