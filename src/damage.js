// Reads a boss fight off the picture: the damage numbers that jump up above
// the boss, the small HP bar over its head, and whether the player's own MP
// went down (which is when one of the numbers is theirs). Plain arithmetic on
// pixels, no DOM: it runs in tests.
//
// A damage number is drawn with the game's own digits: an orange (normal) or
// pink (critical) filling inside a white and a black line. The lines keep the
// fillings of two digits apart, so each filling is one connected patch of
// colour, and the patch is compared with the pictures of the ten digits.

export const SETS = { red: ["NoRed1", "NoRed0"], crit: ["NoCri1", "NoCri0"] }; // the first digit of a number is a bigger one
const FITS = 0.62; // how alike a patch and a digit have to be (1: the same, whatever the number has faded to)
const CLEAR = 0.12; // …and how much less alike the next digit has to be

/** Whether a colour can be the filling of a digit: strong red with little green or little blue. */
const filling = (r, g, b) => r >= 140 && r - Math.min(g, b) >= 62 && (b < 130 || g < 130);

/** Connected patches of the filling inside `box`, as { x0, y0, x1, y1, n }. */
function patches(img, box, least) {
  const { width: W, data } = img, w = box.x1 - box.x0, h = box.y1 - box.y0, mask = new Uint8Array(w * h), out = [], stack = [];
  for (let y = 0, i = 0; y < h; y++) for (let x = 0, p = ((y + box.y0) * W + box.x0) * 4; x < w; x++, p += 4, i++) mask[i] = filling(data[p], data[p + 1], data[p + 2]) ? 1 : 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i]) continue;
    const c = { x0: w, y0: h, x1: 0, y1: 0, n: 0 };
    mask[i] = 0; stack.push(i);
    while (stack.length) {
      const q = stack.pop(), x = q % w, y = (q - x) / w;
      c.n += 1;
      if (x < c.x0) c.x0 = x; if (x > c.x1) c.x1 = x; if (y < c.y0) c.y0 = y; if (y > c.y1) c.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const xx = x + dx, yy = y + dy, k = yy * w + xx;
        if (xx >= 0 && yy >= 0 && xx < w && yy < h && mask[k]) { mask[k] = 0; stack.push(k); }
      }
    }
    if (c.n >= least) out.push({ x0: c.x0 + box.x0, y0: c.y0 + box.y0, x1: c.x1 + box.x0, y1: c.y1 + box.y0, n: c.n });
  }
  return out;
}

/** A digit's picture (RGBA) made ready: its solid pixels, and where its filling is. */
export function makeDigit(image, digit, kind, first) {
  const { width: w, height: h, data } = image, at = [];
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = (y * w + x) * 4;
    if (data[p + 3] < 200) continue;
    at.push(x, y, data[p], data[p + 1], data[p + 2]);
    if (filling(data[p], data[p + 1], data[p + 2])) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  return x1 < 0 ? null : { digit, kind, first, w, h, at: Int16Array.from(at), fill: { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 } };
}

/**
 * How alike the picture at (x, y) and a digit are, from -1 to 1: whether it is
 * bright where the digit is bright. A number that fades out, or lies over a
 * lighter wall, keeps that. Only the part inside `see` is asked: other numbers
 * may cover the rest. `every`: only every so many pixels are asked.
 */
function likeness(img, d, x, y, see, every) {
  const { width: W, height: H, data } = img, { at } = d;
  let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let i = 0; i < at.length; i += 5 * every) {
    const xx = x + at[i], yy = y + at[i + 1];
    if (xx < see.x0 || yy < see.y0 || xx > see.x1 || yy > see.y1 || xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const p = (yy * W + xx) * 4;
    const a = 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2], b = 0.3 * at[i + 2] + 0.59 * at[i + 3] + 0.11 * at[i + 4];
    n += 1; sa += a; sb += b; aa += a * a; bb += b * b; ab += a * b;
  }
  const va = aa - (sa * sa) / n, vb = bb - (sb * sb) / n;
  return n < 30 || va < n * 100 ? -1 : (ab - (sa * sb) / n) / Math.sqrt(va * vb);
}

/** The digit a patch is, or null. */
function digitAt(img, patch, digits) {
  const w = patch.x1 - patch.x0 + 1, h = patch.y1 - patch.y0 + 1, rough = [];
  const see = { x0: patch.x0 - 3, y0: patch.y0 - 3, x1: patch.x1 + 2, y1: patch.y1 + 3 };
  for (const d of digits) {
    const short = d.fill.h - h; // the row above or below may cover a part of it, and the next digit its right side
    if (short < -4 || short > d.fill.h * 0.42 || w - d.fill.w > 4 || d.fill.w - w > 9) continue;
    let top = null;
    const x0 = patch.x0 - d.fill.x, low = patch.y1 + 1 - d.fill.h - d.fill.y, high = patch.y0 - d.fill.y;
    for (const y0 of short > 4 ? [low, high] : [low]) for (let dy = -2; dy <= 2; dy += 2) for (let dx = -2; dx <= 2; dx += 2) {
      const like = likeness(img, d, x0 + dx, y0 + dy, see, 5) - Math.max(0, short - 4) * 0.004;
      if (like > (top?.like ?? 0.35)) top = { d, x: x0 + dx, y: y0 + dy, like };
    }
    if (top) rough.push(top);
  }
  const close = rough.sort((a, b) => b.like - a.like).slice(0, 6).map((r) => {
    const best = { ...r, like: -1 };
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const like = likeness(img, r.d, r.x + dx, r.y + dy, see, 1); if (like > best.like) Object.assign(best, { x: r.x + dx, y: r.y + dy, like }); }
    return best;
  }).sort((a, b) => b.like - a.like);
  const best = close[0], next = close.find((c) => c.d.digit !== best.d.digit);
  return best && best.like >= FITS && best.like - (next?.like ?? -1) >= CLEAR ? { ...best, off: 1 - best.like } : null;
}

/** Whether there is more of the number's colour right after its last digit: then it was not read to its end. */
function cutOff(img, last, thin) {
  let n = 0;
  for (let y = Math.max(0, last.y0); y <= Math.min(img.height - 1, last.y1); y++) for (let x = last.x1 + 3; x < Math.min(img.width, last.x1 + 3 + thin); x++) {
    const p = (y * img.width + x) * 4;
    if (filling(img.data[p], img.data[p + 1], img.data[p + 2])) n += 1;
  }
  return n > thin * (last.y1 - last.y0) * 0.12;
}

/**
 * The damage numbers inside `area` ({ x0, y0, x1, y1 }), as { value, crit, x
 * (middle), y (bottom), off, digits }. Only numbers read in full: one with a
 * digit that cannot be told apart is left out, it will be clearer in the next
 * picture.
 */
export function readNumbers(img, digits, area) {
  const box = { x0: Math.max(0, Math.floor(area.x0)), y0: Math.max(0, Math.floor(area.y0)), x1: Math.min(img.width, Math.ceil(area.x1)), y1: Math.min(img.height, Math.ceil(area.y1)) };
  if (box.x1 - box.x0 < 8 || box.y1 - box.y0 < 8 || !digits?.length) return [];
  const small = Math.min(...digits.map((d) => d.fill.h)), thin = Math.min(...digits.map((d) => d.fill.w)), big = Math.max(...digits.map((d) => d.fill.h)), wide = Math.max(...digits.map((d) => d.w));
  const found = patches(img, box, small * thin * 0.35)
    .filter((c) => c.y1 - c.y0 + 1 >= small * 0.58 && c.y1 - c.y0 + 1 <= big + 4)
    .map((c) => { const got = digitAt(img, c, digits); return { ...c, got, foot: got ? got.y + got.d.fill.y + got.d.fill.h - 1 : c.y1 }; }) // foot: where its bottom is, seen or not
    .sort((a, b) => a.x0 - b.x0);
  const out = [], used = new Set();
  for (const start of found) {
    if (!start.got?.d.first || used.has(start)) continue;
    const row = [start];
    for (;;) { // the digit to the right, on the same line
      const last = row.at(-1), gap = wide * 0.45;
      const next = found.find((c) => !used.has(c) && !row.includes(c) && c.x0 > last.x0 + thin * 0.6 && c.x0 - last.x1 < gap && c.x0 - last.x1 > -thin * 0.5 && Math.abs(c.foot - last.foot) <= big * 0.28);
      if (!next || next.got?.d.first) break;
      row.push(next);
    }
    if (row.some((c) => !c.got || c.got.d.kind !== start.got.d.kind) || row.length > 6) continue;
    if (cutOff(img, row.at(-1), thin)) continue;
    row.forEach((c) => used.add(c));
    if (row[0].got.d.digit === 0) continue; // a number does not begin with 0
    if (row.length === 1 && start.got.off > 0.12) continue; // one digit alone has to be a clear one: a rest of something else often looks like a 1
    out.push({ value: Number(row.map((c) => c.got.d.digit).join("")), crit: start.got.d.kind === "crit", x: (row[0].x0 + row.at(-1).x1) / 2, y: start.foot, off: row.reduce((s, c) => s + c.got.off, 0) / row.length, digits: row.length });
  }
  return out;
}

const RISE = 31; // how many pixels a second a number goes up, at the game's own size
const LIVES = 1400; // and for how many milliseconds it can be followed

/** Whether two readings can be of one number: one digit is different, or one of them was cut short. */
function nearly(a, b) {
  const [s, l] = [String(a), String(b)].sort((x, y) => x.length - y.length);
  if (s.length !== l.length) return l.length - s.length === 1 && s.length > 1 && (l.startsWith(s) || l.endsWith(s));
  return [...s].filter((c, i) => c !== l[i]).length <= 1 && s.length > 1;
}

/**
 * Follows the numbers from picture to picture, so that each is counted once
 * although it is seen several times. push(numbers, now) returns the ones that
 * are new. What a number says is settled by its best reading.
 */
export class Hits {
  constructor(scale = 1) { this.scale = scale; this.live = []; this.total = 0; this.count = 0; }

  push(numbers, now) {
    const k = this.scale, fresh = [], free = new Set(numbers);
    this.live = this.live.filter((h) => now - h.time <= LIVES);
    const up = (h) => h.y - (RISE * k * (now - h.time)) / 1000;
    const pair = (test) => {
      const pairs = [];
      for (const h of this.live) if (h.time !== now) for (const n of free) { const cost = test(h, n); if (cost !== null) pairs.push([cost, h, n]); }
      const moved = [];
      for (const [, h, n] of pairs.sort((a, b) => a[0] - b[0])) {
        if (h.time === now || !free.has(n)) continue;
        free.delete(n);
        moved.push([n.x - h.x, n.y - up(h)]);
        if (n.off < h.off || n.digits > h.digits) { this.total += n.value - h.value; Object.assign(h, { value: n.value, off: n.off, digits: n.digits, crit: n.crit }); }
        Object.assign(h, { x: n.x, y: n.y, time: now });
      }
      return moved;
    };
    const mid = (list) => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)];
    // The same number again, wherever the camera has moved to; then what is left, at the place it should be by now.
    const moved = pair((h, n) => (h.value === n.value && n.value > 9 && Math.abs(n.x - h.x) <= 70 * k && Math.abs(n.y - up(h)) <= (Math.abs(n.x - h.x) > 8 * k ? 40 : 14) * k ? Math.abs(n.x - h.x) + Math.abs(n.y - up(h)) : null));
    const [sx, sy] = moved.length ? [mid(moved.map((m) => m[0])), mid(moved.map((m) => m[1]))] : [0, 0];
    pair((h, n) => { const dx = Math.abs(n.x - h.x - sx), dy = Math.abs(n.y - up(h) - sy); return dx <= 14 * k && dy <= 9 * k && nearly(h.value, n.value) ? dx + dy : null; });
    for (const n of free) {
      const hit = { ...n, time: now, born: now };
      this.live.push(hit);
      this.total += n.value;
      this.count += 1;
      fresh.push(hit);
    }
    return fresh;
  }
}

const WHITE = 110; // a line one pixel thick, in a picture that was moved by a part of a pixel on its way, is that dim

/**
 * The small HP bar the game draws over the head of a monster that was hit: a
 * black box of 50 by 10 pixels with a white line inside it, and a green part
 * as long as the HP that is left. Returns { share (0 to 1), x, y } or null.
 */
export function readGauge(img, area, scale = 1) {
  const { width: W, height: H, data } = img, w = Math.round(50 * scale), h = Math.round(10 * scale), inner = w - Math.round(6 * scale);
  const x0 = Math.max(0, Math.floor(area.x0)), x1 = Math.min(W - w, Math.ceil(area.x1)), y0 = Math.max(0, Math.floor(area.y0)), y1 = Math.min(H - h, Math.ceil(area.y1));
  // Brightness, not colour: a shared picture keeps its colours at half the sharpness, so the green runs into the thin white line.
  const light = (x, y) => { const p = (y * W + x) * 4; return 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2]; };
  const top = Math.round(scale), low = h - 1 - Math.round(scale), side = Math.round(scale);
  let best = null;
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (light(x + (w >> 1), y + top) < WHITE || light(x + (w >> 2), y + low) < WHITE || light(x + side + 2, y + top) < WHITE) continue;
      let white = 0, black = 0, sum = 0, sides = 0;
      for (let i = side + 1; i < w - side - 1; i++) for (const yy of [y + top, y + low]) { const v = light(x + i, yy); sum += v; white += v >= WHITE; }
      const line = (w - 2 * side - 2) * 2;
      if (white < line * 0.9 || sum < line * 160) continue;
      for (let yy = y + top + 1; yy < y + low; yy++) sides += (light(x + side, yy) >= WHITE) + (light(x + w - 1 - side, yy) >= WHITE);
      if (sides < (low - top - 1) * 2 * 0.7) continue;
      for (let i = 0; i < w; i++) black += (light(x + i, y) <= 100) + (light(x + i, y + h - 1) <= 100);
      if (black < w * 2 * 0.85) continue;
      const row = y + Math.round(4 * scale), from = x + Math.round(3 * scale);
      let green = 0, dark = 0;
      for (let i = 0; i < inner; i++) {
        const p = (row * W + from + i) * 4;
        if (data[p + 1] >= 120 && data[p + 1] > data[p] + 25 && data[p + 1] > data[p + 2] + 25) green += 1; else if (light(from + i, row) <= 100) dark += 1;
      }
      if (green + dark < inner * 0.88) continue;
      const fits = white / (w * 2) + black / (w * 2) + (green + dark) / inner;
      if (!best || fits > best.fits) best = { share: Math.min(1, green / inner), x, y, fits };
    }
  }
  return best && { share: best.share, x: best.x, y: best.y };
}

/** The pictures of the digits, loaded from maplestory.io like the monsters' pictures: [{ digit, kind, first, img }]. `json(url)` and `image(src)` as in looks.js. */
export async function digitPictures({ json, image }) {
  const base = "https://maplestory.io/api/wz/GMS/83/Effect/BasicEff.img", jobs = [], out = [];
  for (const [kind, [big, small]] of Object.entries(SETS)) for (const [set, first] of [[big, true], [small, false]]) for (let digit = 0; digit < 10; digit++) jobs.push({ set, kind, first, digit });
  for (let i = 0; i < jobs.length; i += 5) { // a few at a time: the service is someone else's
    out.push(...await Promise.all(jobs.slice(i, i + 5).map(async ({ set, kind, first, digit }) => {
      const { value } = await json(`${base}/${set}/${digit}`);
      if (!/^[A-Za-z0-9+/=]+$/.test(value ?? "")) throw new Error("no digit");
      return { digit, kind, first, img: await image(`data:image/png;base64,${value}`) };
    })));
  }
  return out;
}

/** The same, ready to be looked for at `scale` times their size. `read(img, scale)` as in looks.js. */
export const digitsOf = (pictures, read, scale = 1) => pictures.map(({ digit, kind, first, img }) => makeDigit(read(img, scale), digit, kind, first)).filter(Boolean);

/**
 * Watches the player's own MP, in the bar at the bottom of the game (which may be a window in the middle of the shared screen): push(img)
 * tells whether it went down since the last picture, which is what using a
 * skill does. The bar is found by its colours, a red one and a blue one at a
 * fixed distance from it, and the figures above it are compared, not read:
 * they changed, and the bar did not grow.
 */
export class MpWatch {
  constructor(scale = 1) { Object.assign(this, { scale, at: null, figures: null, fill: 0, tries: 0 }); }

  /** Where the blue bar is, or null. */
  find(img) {
    const { width: W, height: H, data } = img, k = this.scale;
    const red = (p) => data[p] >= 110 && data[p + 1] <= 75 && data[p + 2] <= 70, blue = (p) => data[p + 2] >= 130 && data[p + 2] - data[p] >= 55 && data[p + 2] - data[p + 1] >= 25;
    const rows = new Map();
    for (let y = Math.floor(H * 0.3); y < H - 2; y++) {
      let run = 0, start = -1;
      for (let x = 0; x < W; x++) {
        const p = (y * W + x) * 4;
        if (red(p)) { if (!run++) start = x; continue; }
        if (run >= 4 * k) {
          for (let b = start + Math.round(98 * k); b <= start + Math.round(118 * k) && b + 4 < W; b++) {
            const q = (y * W + b) * 4;
            if (!blue(q) || !blue(q + 4) || !blue(q + 12)) continue;
            const key = `${start >> 1},${b >> 1}`, r = rows.get(key) ?? { x: b, top: y, low: y, n: 0, red: start };
            r.n += 1; r.low = y; rows.set(key, r);
            break;
          }
        }
        run = 0;
      }
    }
    // The leftmost: further right there are a red and a blue button. Without gaps between its rows: a bar, not a pattern.
    const best = [...rows.values()].filter((r) => r.n >= 3 * k && r.low - r.top <= 24 * k && r.n >= (r.low - r.top + 1) * 0.7).sort((a, b) => a.red - b.red)[0];
    return best ? { ...best, wide: best.x - best.red } : null;
  }

  look(img) {
    const { width: W, data } = img, { x, top, low, wide } = this.at, k = this.scale;
    const box = { x0: x + Math.round(18 * k), x1: Math.min(W, x + wide), y0: Math.max(0, top - Math.round(16 * k)), y1: Math.max(1, top - Math.round(3 * k)) };
    const figures = new Uint8Array(Math.max(0, (box.x1 - box.x0) * (box.y1 - box.y0)));
    for (let y = box.y0, i = 0; y < box.y1; y++) for (let xx = box.x0; xx < box.x1; xx++, i++) { const p = (y * W + xx) * 4; figures[i] = 0.3 * data[p] + 0.59 * data[p + 1] + 0.11 * data[p + 2]; }
    const mid = (top + low) >> 1;
    let fill = 0;
    for (let xx = x; xx < Math.min(W, x + wide); xx++) { const p = (mid * W + xx) * 4; if (data[p + 2] - data[p] >= 40 && data[p + 2] >= 110) fill = xx - x + 1; }
    return { figures, fill };
  }

  push(img) {
    if (!this.at) {
      if (this.tries++ % 10) return false; // the bar is not looked for in every picture
      this.at = this.find(img);
      if (!this.at) return false;
    }
    const { figures, fill } = this.look(img), was = this.figures, before = this.fill;
    if (!fill) { this.at = this.figures = null; return false; } // nothing blue is left there: another window lies over it, or no MP
    Object.assign(this, { figures, fill });
    if (!was || was.length !== figures.length) return false;
    let changed = 0;
    for (let i = 0; i < figures.length; i++) if (Math.abs(figures[i] - was[i]) > 60) changed += 1;
    return changed >= 5 * this.scale && changed < figures.length * 0.3 && fill <= before;
  }
}

/** Everything that is read of a fight in one picture. `boss`: where it was last seen, in the picture's pixels. */
export class FightReader {
  constructor(digits, scale = 1) { Object.assign(this, { digits, scale, hits: new Hits(scale), mp: new MpWatch(scale) }); }

  read(img, boss, now) {
    const k = this.scale, mid = boss.x + boss.w / 2;
    const numbers = this.digits ? readNumbers(img, this.digits, { x0: mid - 130 * k, x1: mid + 130 * k, y0: boss.y - 190 * k, y1: boss.y + boss.h * 0.75 }) : [];
    const fresh = this.hits.push(numbers, now).filter((h) => Math.abs(h.x - mid) <= boss.w * 0.5); // the others jumped up from its neighbours
    const bar = readGauge(img, { x0: mid - 25 * k - 22 * k, x1: mid - 25 * k + 22 * k, y0: boss.y - 45 * k, y1: boss.y + 25 * k }, k);
    return { hits: fresh, gauge: bar, spent: this.mp.push(img) };
  }
}

const ADVANCES = [24, 20, 22, 22, 24, 23, 24, 22, 24, 24]; // how far each digit moves the next one on
/** Where the game puts the digits of a number: [{ digit, first, x, dy }], x from its middle. For the demo screen and the tests. */
export function layout(value, crit = false) {
  const s = [...String(value)].map(Number), adv = (d, first) => ADVANCES[d] + (crit ? (first ? 8 : 4) : first ? 2 : 0);
  const steps = s.map((d, i) => (i === 0 ? adv(d, true) : i < s.length - 1 ? (adv(d, false) + adv(s[i + 1], false)) / 2 : adv(d, false)));
  let x = -steps.reduce((a, b) => a + b, 0) / 2;
  return s.map((digit, i) => { const at = { digit, first: i === 0, x: Math.round(x), dy: i === 0 ? 0 : (i - 1) % 2 ? -2 : 2 }; x += steps[i]; return at; });
}
