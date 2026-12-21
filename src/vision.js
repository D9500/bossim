// Pure image functions. No DOM: they take { width, height, data } (RGBA),
// like ImageData, so they also run in Node for the tests.

/** RGBA image -> { w, h, data: Uint8Array } of brightness 0..255. */
export function toGray(img) {
  const { width: w, height: h, data } = img;
  const out = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < out.length; i++, p += 4) {
    out[i] = (data[p] * 77 + data[p + 1] * 150 + data[p + 2] * 29) >> 8;
  }
  return { w, h, data: out };
}

/**
 * Finds every place where `tpl` appears in `hay` (both gray images).
 * Score 1 is a pixel-perfect match; `threshold` is the lowest score kept.
 * Overlapping hits are merged, so each appearance is returned once.
 */
export function findMatches(hay, tpl, { threshold = 0.9, max = 200 } = {}) {
  const W = hay.w - tpl.w;
  const H = hay.h - tpl.h;
  if (W < 0 || H < 0) return [];
  const n = tpl.w * tpl.h;
  const limit = (1 - threshold) * 255 * n; // most total difference allowed
  const h = hay.data;
  const t = tpl.data;
  const hits = [];
  for (let y = 0; y <= H; y++) {
    for (let x = 0; x <= W; x++) {
      let sad = 0;
      for (let ty = 0; ty < tpl.h && sad <= limit; ty++) {
        let hp = (y + ty) * hay.w + x;
        let tp = ty * tpl.w;
        for (const end = tp + tpl.w; tp < end; tp++, hp++) {
          const d = h[hp] - t[tp];
          sad += d < 0 ? -d : d;
        }
      }
      if (sad <= limit && hits.length < 20000) hits.push({ x, y, score: 1 - sad / (255 * n) });
    }
  }
  hits.sort((a, b) => b.score - a.score);
  const kept = [];
  for (const hit of hits) {
    const clash = kept.some((k) => Math.abs(k.x - hit.x) < tpl.w * 0.6 && Math.abs(k.y - hit.y) < tpl.h * 0.6);
    if (!clash) kept.push(hit);
    if (kept.length >= max) break;
  }
  return kept;
}

/** Share (0..1) of pixels whose colour is within `tolerance` of [r, g, b]. */
export function colorRatio(img, [r, g, b], tolerance = 40) {
  const { data } = img;
  let hit = 0;
  for (let p = 0; p < data.length; p += 4) {
    if (Math.abs(data[p] - r) <= tolerance && Math.abs(data[p + 1] - g) <= tolerance && Math.abs(data[p + 2] - b) <= tolerance) hit++;
  }
  return data.length ? hit / (data.length / 4) : 0;
}

/** Share (0..1) of pixels that differ between two gray images of one size. */
export function changeRatio(a, b, minDiff = 24) {
  if (!a || !b || a.data.length !== b.data.length) return 0;
  let changed = 0;
  for (let i = 0; i < a.data.length; i++) if (Math.abs(a.data[i] - b.data[i]) > minDiff) changed++;
  return a.data.length ? changed / a.data.length : 0;
}

/** Shrinks a gray image by a whole factor, averaging each block. */
export function shrink(gray, factor) {
  if (factor <= 1) return gray;
  const w = Math.floor(gray.w / factor);
  const h = Math.floor(gray.h / factor);
  const data = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let dy = 0; dy < factor; dy++) {
        const row = (y * factor + dy) * gray.w + x * factor;
        for (let dx = 0; dx < factor; dx++) sum += gray.data[row + dx];
      }
      data[y * w + x] = sum / (factor * factor);
    }
  }
  return { w, h, data };
}

/** Grows every marked pixel of a 0/1 mask by one pixel, to join close parts. */
export function dilate(mask, w, h) {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      out[i] = mask[i] || (x > 0 && mask[i - 1]) || (x < w - 1 && mask[i + 1]) || (y > 0 && mask[i - w]) || (y < h - 1 && mask[i + w]) ? 1 : 0;
    }
  }
  return out;
}

/** Connected groups of marked pixels: [{ x, y, w, h, area }], biggest first. */
export function findBlobs(mask, w, h, minArea = 1) {
  const seen = new Uint8Array(mask.length);
  const stack = new Int32Array(mask.length);
  const blobs = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    let top = 0, area = 0, x0 = w, y0 = h, x1 = 0, y1 = 0;
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const i = stack[--top];
      const x = i % w;
      const y = (i - x) / w;
      area++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x > 0 && mask[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; stack[top++] = i - 1; }
      if (x < w - 1 && mask[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; stack[top++] = i + 1; }
      if (y > 0 && mask[i - w] && !seen[i - w]) { seen[i - w] = 1; stack[top++] = i - w; }
      if (y < h - 1 && mask[i + w] && !seen[i + w]) { seen[i + w] = 1; stack[top++] = i + w; }
    }
    if (area >= minArea) blobs.push({ x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1, area });
  }
  return blobs.sort((a, b) => b.area - a.area);
}

/** The game's map label: a pale blue box with the street and map name, above the minimap, top left. */
export const MAP_LABEL = { area: { x: 0, y: 0, w: 0.42, h: 0.3 }, color: [164, 187, 203], folded: [221, 221, 221] };

/**
 * Whether the game's map label is on the picture: then it is the game itself,
 * not its login or character select screen, nor a picture torn while the
 * window was redrawn (where an alert was once raised by mistake, 2026-12-21).
 */
export function mapLabelShown(img) {
  const w = Math.round(img.width * MAP_LABEL.area.w), h = Math.round(img.height * MAP_LABEL.area.h);
  const part = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  for (let y = 0; y < h; y++) part.data.set(img.data.subarray(y * img.width * 4, (y * img.width + w) * 4), y * w * 4);
  const box = colorBox(part, MAP_LABEL.color);
  if (box && box.w >= 40 && box.h >= 12) return true;
  // The minimap folded up: one flat grey bar, "Street : Map" on it (2026-12-21, by Mano).
  const bar = colorBox(part, MAP_LABEL.folded, 6);
  return Boolean(bar && bar.w >= 120 && bar.h >= 10 && bar.h <= 30);
}

/**
 * How many rows of `box` in `img` hold one colour over at least half the box:
 * the straight edges and flat panels of a window of the game, which no
 * monster has. 0..h. Rows only: a window is wide, while a player or a pillar
 * of the scenery may be one colour from top to bottom.
 */
export function ruledRows(img, box, tolerance = 6) {
  const x0 = Math.max(0, Math.round(box.x)), y0 = Math.max(0, Math.round(box.y));
  const x1 = Math.min(img.width, Math.round(box.x + box.w)), y1 = Math.min(img.height, Math.round(box.y + box.h));
  const { data, width } = img, same = (p, q) => Math.abs(data[p] - data[q]) <= tolerance && Math.abs(data[p + 1] - data[q + 1]) <= tolerance && Math.abs(data[p + 2] - data[q + 2]) <= tolerance;
  let lines = 0;
  for (let y = y0; y < y1; y++) {
    let run = 0, best = 0;
    for (let x = x0 + 1; x < x1; x++) { run = same((y * width + x) * 4, (y * width + x - 1) * 4) ? run + 1 : 0; best = Math.max(best, run); }
    if (best >= (x1 - x0) / 2) lines += 1;
  }
  return lines;
}

/**
 * The biggest patch of one flat colour in an RGBA image: { x, y, w, h } or null.
 * Used to find a panel of the game by its background colour.
 */
export function colorBox(img, [r, g, b], tolerance = 24, minShare = 0.004) {
  const { width: w, height: h, data } = img;
  const mask = new Uint8Array(w * h);
  for (let i = 0, p = 0; i < mask.length; i++, p += 4) {
    if (Math.abs(data[p] - r) <= tolerance && Math.abs(data[p + 1] - g) <= tolerance && Math.abs(data[p + 2] - b) <= tolerance) mask[i] = 1;
  }
  // Text sits on the panel and cuts it into pieces: grow the mask twice so they join.
  const blob = findBlobs(dilate(dilate(mask, w, h), w, h), w, h, w * h * minShare)[0];
  if (!blob) return null;
  // The patch may go on below the panel in the same colour (the frame around the minimap). Keep the
  // first run of rows from the top with a real share of this colour (letters on the panel hide part of it).
  // Not the tallest: by Mano the minimap is narrow, its frame wide, and that run was taller (2026-12-21).
  const runs = [];
  let run = null;
  for (let y = blob.y; y <= blob.y + blob.h; y++) {
    let hits = 0;
    if (y < blob.y + blob.h) for (let x = blob.x; x < blob.x + blob.w; x++) hits += mask[y * w + x];
    if (hits >= blob.w * 0.15) run = run ? { y: run.y, h: run.h + 1 } : { y, h: 1 };
    else { if (run) runs.push(run); run = null; }
  }
  const best = runs.find((r) => r.h >= 12) ?? runs.reduce((a, b) => (!a || b.h > a.h ? b : a), null);
  return best ? { x: blob.x, y: best.y, w: blob.w, h: best.h } : null;
}

// ---------- Looking a known picture up in the frame ----------
// A monster's own picture (its sprite, with see-through parts around it) is
// searched for in the frame. That tells a boss from a pile of small monsters
// that is merely as big. Three things make the search hold up on a real
// screen, where the picture is never quite the sprite:
//  - The first pass goes by order, not by colour: "this spot is brighter than
//    that one". A screen that is darker, brighter or tinted keeps the order.
//  - The comparison works out how the screen changed the colours (toneAt) and
//    allows for it. A pixel fits when it is within the range of the sprite's
//    3×3 pixels around it, so a blur or half a pixel's shift does no harm.
//  - The verdict (scoreOf) leaves room for what stands in front of a monster,
//    and for the edge of the screen: those spoil a part of it and leave the
//    rest perfect. A thing that merely resembles it is half right all over.

/** The picture turned left to right. Monsters face both ways. */
export function flipImage(img) {
  const { width: w, height: h, data } = img;
  const out = new Uint8ClampedArray(data.length);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const from = (y * w + x) * 4, to = (y * w + (w - 1 - x)) * 4;
      out[to] = data[from]; out[to + 1] = data[from + 1]; out[to + 2] = data[from + 2]; out[to + 3] = data[from + 3];
    }
  }
  return { width: w, height: h, data: out };
}

/** The picture at `scale` times its size, smoothed like a game drawn enlarged (or shrunk) on screen. */
export function resizeImage(img, scale) {
  if (scale === 1) return img;
  const { width: w, height: h, data } = img;
  const W = Math.max(1, Math.round(w * scale)), H = Math.max(1, Math.round(h * scale));
  const out = new Uint8ClampedArray(W * H * 4);
  // Each new pixel is the average of the old ones it covers, and at least one old pixel wide.
  const span = (size, to) => Array.from({ length: to }, (_, i) => {
    const middle = (i + 0.5) * size / to, half = Math.max(1, size / to);
    const list = [];
    let sum = 0;
    for (let k = Math.max(0, Math.floor(middle - half)); k <= Math.min(size - 1, Math.ceil(middle + half)); k++) {
      const weight = 1 - Math.abs(k + 0.5 - middle) / half;
      if (weight > 0) { list.push([k, weight]); sum += weight; }
    }
    return list.map(([k, weight]) => [k, weight / sum]);
  });
  const across = span(w, W), down = span(h, H);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (const [sy, wy] of down[y]) {
        for (const [sx, wx] of across[x]) {
          const p = (sy * w + sx) * 4, part = wx * wy * data[p + 3];
          r += data[p] * part; g += data[p + 1] * part; b += data[p + 2] * part; a += part;
        }
      }
      const to = (y * W + x) * 4;
      if (a > 0) { out[to] = r / a; out[to + 1] = g / a; out[to + 2] = b / a; out[to + 3] = a; }
    }
  }
  return { width: W, height: H, data: out };
}

/** The same "random" numbers every time, so results repeat. */
function mixer() {
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  return (list) => {
    for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }
    return list;
  };
}

/** An object whose values are worked out when they are first asked for: of many sprites only a part is ever needed. */
function later(makers) {
  const out = {};
  for (const [name, make] of Object.entries(makers)) {
    let made;
    Object.defineProperty(out, name, { enumerable: true, get: () => (made ??= make()) });
  }
  return out;
}

/**
 * A picture with see-through parts, made ready for findSprite. `img` is RGBA.
 *  - `safe`: solid points whose surroundings, `reach` pixels each way, are
 *    solid and nearly one colour, spread over the picture. A search that moves
 *    `step` pixels at a time is never more than `reach` away from the true
 *    place, and there these points still land on their colour.
 *  - `pairs`: two safe points near each other, the first clearly brighter than
 *    the second, and by how much at least it has to be (`least`): the quick
 *    first pass. `all` is for the whole picture; `left`, `right` and `top` are
 *    for a monster of which only that half can be seen.
 *  - `fine`: the solid pixels on a 2-pixel grid, from dark to bright: the full
 *    comparison. Each has the range of colours around it, its cell (the
 *    picture is cut into cells × cells) and its brightness group (the dark,
 *    the middle or the bright third).
 *  - `thin`: some 300 of the fine points: enough to tell which of a few
 *    neighbouring places fits best.
 * A big picture is searched for in bigger steps (faster); one too detailed for
 * its step gets a smaller one. Returns null
 * when the picture has too little to go by.
 */
export function makeSprite(img, { step = Math.min(img.width, img.height) >= 80 ? 6 : 4, flat = 30 } = {}) {
  const { width: w, height: h, data } = img;
  const gray = toGray(img).data;
  const points = []; // [brightness, x, y] of the solid pixels on the grid
  let solid = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] < 250) continue;
      solid += 1;
      if (x % 2 === 0 && y % 2 === 0) points.push([gray[y * w + x], x, y]);
    }
  }
  if (solid < 120 || points.length < 60) return null;
  points.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);

  const mix = mixer();
  let safe = [], couples = [];
  for (; step >= 1; step--) {
    const reach = Math.ceil(step / 2);
    const cell = Math.max(4, 2 * step); // at most one point per cell, so they are spread out
    const best = new Map(); // cell -> [distance to the cell's middle, x, y]
    for (let y = reach; y < h - reach; y++) {
      for (let x = reach; x < w - reach; x++) {
        let lo0 = 255, lo1 = 255, lo2 = 255, hi0 = 0, hi1 = 0, hi2 = 0, ok = true;
        for (let dy = -reach; dy <= reach && ok; dy++) {
          for (let dx = -reach; dx <= reach; dx++) {
            const p = ((y + dy) * w + x + dx) * 4;
            if (data[p + 3] < 250) { ok = false; break; }
            if (data[p] < lo0) lo0 = data[p];
            if (data[p] > hi0) hi0 = data[p];
            if (data[p + 1] < lo1) lo1 = data[p + 1];
            if (data[p + 1] > hi1) hi1 = data[p + 1];
            if (data[p + 2] < lo2) lo2 = data[p + 2];
            if (data[p + 2] > hi2) hi2 = data[p + 2];
          }
        }
        if (!ok || hi0 - lo0 > flat || hi1 - lo1 > flat || hi2 - lo2 > flat) continue;
        const key = Math.floor(y / cell) * 4096 + Math.floor(x / cell);
        const d = Math.abs((x % cell) - cell / 2) + Math.abs((y % cell) - cell / 2);
        if (!best.has(key) || d < best.get(key)[0]) best.set(key, [d, x, y]);
      }
    }
    safe = mix([...best.values()].map(([, x, y]) => [x, y])).slice(0, 110); // plenty, for a big picture too
    // The pairs: not too far from each other, so that what hides one often hides both or neither.
    const far = Math.max(w, h) * 0.3;
    for (const apart of [45, 28, 16]) {
      couples = [];
      for (const [ax, ay] of safe) {
        for (const [bx, by] of safe) {
          const d = gray[ay * w + ax] - gray[by * w + bx];
          if (d >= apart && Math.hypot(ax - bx, ay - by) <= far) couples.push([ax, ay, bx, by, d]);
        }
      }
      if (couples.length >= 40) break;
    }
    if ((safe.length >= 24 && couples.length >= 40) || step === 1) break;
  }
  if (safe.length < 12 || couples.length < 16) return null;
  mix(couples);
  /** Up to `most` pairs that pass `test`, no point in many of them; the ones furthest apart first, as few other places have those. */
  const choose = (test, most) => {
    const used = new Map(), out = new Set();
    const uses = (x, y) => used.get(y * 4096 + x) ?? 0;
    for (let cap = 1; cap <= 4 && out.size < most; cap++) {
      for (const pair of couples) {
        if (out.size >= most) break;
        const [ax, ay, bx, by] = pair;
        if (out.has(pair) || uses(ax, ay) >= cap || uses(bx, by) >= cap || !test(pair)) continue;
        used.set(ay * 4096 + ax, uses(ax, ay) + 1);
        used.set(by * 4096 + bx, uses(bx, by) + 1);
        out.add(pair);
      }
    }
    const list = [...out].sort((a, b) => b[4] - a[4]);
    return { n: list.length, xy: Int16Array.from(list.flatMap((p) => p.slice(0, 4))), least: Uint8Array.from(list, (p) => Math.max(8, Math.round(p[4] * 0.4))) };
  };
  const pairs = later({
    all: () => choose(() => true, 56),
    left: () => choose(([ax, , bx]) => ax < w * 0.52 && bx < w * 0.52, 32),
    right: () => choose(([ax, , bx]) => ax > w * 0.48 && bx > w * 0.48, 32),
    top: () => choose(([, ay, , by]) => ay < h * 0.58 && by < h * 0.58, 32),
  });

  const n = points.length, third = Math.ceil(n / 3);
  const cells = Math.min(5, Math.max(2, Math.floor(Math.sqrt(n / 14))));
  const pack = (every) => {
    const list = points.map(([, x, y], i) => [x, y, Math.floor(i / third)]).filter((_, i) => i % every === 0);
    const set = { n: list.length, xy: new Int16Array(list.length * 2), lo: new Uint8Array(list.length * 3), hi: new Uint8Array(list.length * 3), rgb: new Uint8Array(list.length * 3), cell: new Uint8Array(list.length), group: new Uint8Array(list.length) };
    list.forEach(([x, y, group], i) => {
      set.xy[i * 2] = x; set.xy[i * 2 + 1] = y;
      set.cell[i] = Math.floor(y * cells / h) * cells + Math.floor(x * cells / w);
      set.group[i] = group;
      for (let c = 0; c < 3; c++) {
        let lo = 255, hi = 0;
        for (let yy = Math.max(0, y - 1); yy <= Math.min(h - 1, y + 1); yy++) {
          for (let xx = Math.max(0, x - 1); xx <= Math.min(w - 1, x + 1); xx++) {
            const p = (yy * w + xx) * 4;
            if (data[p + 3] < 250) continue;
            lo = Math.min(lo, data[p + c]); hi = Math.max(hi, data[p + c]);
          }
        }
        set.lo[i * 3 + c] = lo; set.hi[i * 3 + c] = hi; set.rgb[i * 3 + c] = data[(y * w + x) * 4 + c];
      }
    });
    return set;
  };
  const colours = Uint8Array.from(safe.flatMap(([x, y]) => [...data.subarray((y * w + x) * 4, (y * w + x) * 4 + 3)]));
  return Object.assign(later({ fine: () => pack(1), thin: () => pack(Math.max(1, Math.round(n / 300))) }),
    { w, h, step, solid, cells, pairs, safe: { n: safe.length, xy: Int16Array.from(safe.flat()), rgb: colours } });
}

/**
 * The quick first pass: adds to `out` every place from (x0, y0) to (x1, y1),
 * `step` pixels apart, where `quick` of the pairs are in order. A place that
 * falls behind what a true one would have by then is left early.
 */
function scan({ w: W, data }, set, step, x0, y0, x1, y1, quick, out) {
  const m = set.n;
  if (m < 10 || x1 < x0 || y1 < y0) return;
  const { xy, least } = set;
  const bright = new Int32Array(m), dark = new Int32Array(m), stop = new Int16Array(m);
  const allow = m - Math.ceil(m * quick);
  for (let i = 0; i < m; i++) {
    bright[i] = xy[i * 4 + 1] * W + xy[i * 4];
    dark[i] = xy[i * 4 + 3] * W + xy[i * 4 + 2];
    stop[i] = Math.min(allow, Math.floor((i + 1) * (1 - quick) + 1.6 * Math.sqrt((i + 1) * quick * (1 - quick))));
  }
  for (let y = y0; y <= y1; y += step) {
    for (let x = x0, at = y * W + x0; x <= x1; x += step, at += step) {
      let miss = 0, i = 0;
      for (; i < m; i++) if (data[at + bright[i]] - data[at + dark[i]] < least[i] && ++miss > stop[i]) break;
      if (i === m) out.push({ x, y, miss: miss / m });
    }
  }
}

const HOPELESS = 0.75; // a place where less than this part of what is needed fits is not worth the exact look: of 18,800 that passed in the end, about one in a hundred was below it
const AS_IS = Array(3).fill(Uint8Array.from({ length: 256 }, (_, v) => v));
const middleOf = (list) => list.sort((a, b) => a - b)[list.length >> 1];

/**
 * How the screen changed the sprite's colours, as seen at (x, y): for each
 * channel a table from the sprite's value to the screen's, or null when no
 * plausible change explains what is there. Worked out from the safe points by
 * middle values, so points that are hidden do not pull it aside.
 */
function toneAt(data, W, H, x, y, { n, xy, rgb }) {
  const at = []; // [index of the point, where it is in the data]
  for (let i = 0; i < n && at.length < 36; i++) {
    const xx = x + xy[i * 2], yy = y + xy[i * 2 + 1];
    if (xx >= 0 && yy >= 0 && xx < W && yy < H) at.push([i, (yy * W + xx) * 4]);
  }
  if (at.length < 10) return null;
  const gains = [0, 1, 2].map((c) => {
    const slopes = [];
    for (let i = 0; i < at.length; i++) {
      for (let j = i + 1; j < at.length && j < i + 9; j++) {
        const d = rgb[at[i][0] * 3 + c] - rgb[at[j][0] * 3 + c];
        if (d >= 50 || d <= -50) slopes.push((data[at[i][1] + c] - data[at[j][1] + c]) / d);
      }
    }
    return slopes.length >= 9 ? middleOf(slopes) : null;
  });
  const known = gains.filter((g) => g !== null);
  if (!known.length || Math.min(...known) < 0.4 || Math.max(...known) > 1.5 || Math.max(...known) / Math.min(...known) > 1.8) return null;
  const tables = [];
  for (let c = 0; c < 3; c++) {
    const gain = gains[c] ?? middleOf([...known]); // a channel without contrast of its own goes with the others
    const shift = middleOf(at.map(([i, p]) => data[p + c] - gain * rgb[i * 3 + c]));
    if (shift < -40 || shift > 90) return null;
    tables.push(Uint8Array.from({ length: 256 }, (_, v) => Math.max(0, Math.min(255, Math.round(gain * v + shift)))));
  }
  return tables;
}

/** The share of a set's points that fit at (x, y), or 0 as soon as `least` is out of reach. What is outside the image does not fit. */
function shareAt(data, W, H, x, y, { n, xy, lo, hi }, tolerance, [t0, t1, t2], least) {
  const allow = n * (1 - least);
  let miss = 0;
  for (let i = 0, k = 0; i < n; i++, k += 3) {
    const xx = x + xy[i * 2], yy = y + xy[i * 2 + 1];
    if (xx >= 0 && yy >= 0 && xx < W && yy < H) {
      const p = (yy * W + xx) * 4, r = data[p], g = data[p + 1], b = data[p + 2];
      if (r >= t0[lo[k]] - tolerance && r <= t0[hi[k]] + tolerance && g >= t1[lo[k + 1]] - tolerance && g <= t1[hi[k + 1]] + tolerance
        && b >= t2[lo[k + 2]] - tolerance && b <= t2[hi[k + 2]] + tolerance) continue;
    }
    if (++miss > allow) return 0;
  }
  return 1 - miss / n;
}

/** How far a set's points are from their colours at (x, y), a point that is far off counting as 60: tells the exact place from the one beside it. */
function farOff(data, W, H, x, y, { n, xy, rgb }, [t0, t1, t2]) {
  let sum = 0;
  for (let i = 0, k = 0; i < n; i++, k += 3) {
    const xx = x + xy[i * 2], yy = y + xy[i * 2 + 1];
    if (xx < 0 || yy < 0 || xx >= W || yy >= H) { sum += 60; continue; }
    const p = (yy * W + xx) * 4;
    sum += Math.min(60, (Math.abs(data[p] - t0[rgb[k]]) + Math.abs(data[p + 1] - t1[rgb[k + 1]]) + Math.abs(data[p + 2] - t2[rgb[k + 2]])) / 3);
  }
  return sum;
}

/**
 * The full comparison at (x, y): { share, even, solid, low }. `share` is the
 * part of all points that fit, `even` the same for the worst of the three
 * brightness groups. `solid` is the part of the picture that lies in cells
 * where nearly everything fits, `low` how much of the worst brightness group
 * lies in such cells. A plain wall has one brightness: it can pass for one
 * group of a monster, never for all three.
 */
function judge(data, W, H, x, y, { n, xy, lo, hi, cell, group }, cells, tolerance, [t0, t1, t2]) {
  const all = new Uint16Array(cells * cells), fit = new Uint16Array(cells * cells), groups = new Uint16Array(cells * cells * 3);
  const part = [0, 0, 0];
  let hits = 0;
  for (let i = 0, k = 0; i < n; i++, k += 3) {
    all[cell[i]] += 1;
    groups[cell[i] * 3 + group[i]] += 1;
    const xx = x + xy[i * 2], yy = y + xy[i * 2 + 1];
    if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
    const p = (yy * W + xx) * 4, r = data[p], g = data[p + 1], b = data[p + 2];
    if (r >= t0[lo[k]] - tolerance && r <= t0[hi[k]] + tolerance && g >= t1[lo[k + 1]] - tolerance && g <= t1[hi[k + 1]] + tolerance
      && b >= t2[lo[k + 2]] - tolerance && b <= t2[hi[k + 2]] + tolerance) { hits += 1; fit[cell[i]] += 1; part[group[i]] += 1; }
  }
  let solid = 0;
  const got = [0, 0, 0], size = [0, 0, 0];
  for (let c = 0; c < all.length; c++) {
    const good = all[c] >= 4 && fit[c] >= all[c] * 0.75;
    if (good) solid += all[c];
    for (let g = 0; g < 3; g++) { size[g] += groups[c * 3 + g]; if (good) got[g] += groups[c * 3 + g]; }
  }
  return { share: hits / n, even: Math.min(...part.map((v, g) => (size[g] ? v / size[g] : 1))), solid: solid / n, low: Math.min(...got.map((v, g) => (size[g] ? v / size[g] : 1))) };
}

/**
 * One number out of judge's four, 0..1: how sure it is that this is the
 * monster. In its own colours, how much of it fits will do. When the colours
 * had to be changed to fit, many more things fit by chance, spread thinly: then
 * only cells that fit as a whole count, and less.
 * Measured on the game's real pictures, over a cave full of other monsters:
 * nothing but the boss came above 0.43; a boss in full view gets 0.8 or more,
 * one that is half hidden 0.5 or so.
 */
function scoreOf({ share, even, solid, low }, changed) {
  const whole = low >= 0.1 ? solid : 0;
  return changed ? Math.max(0, whole - 0.17) : Math.max(whole, Math.min(share, even + 0.15));
}

/**
 * Finds a prepared sprite in an RGBA image: [{ x, y, w, h, share, score,
 * off }], best first: where its top left corner is, the part of it that fits,
 * how sure it is (see scoreOf), and how far its colours are off on average. A place counts from a score of `need`.
 * `area` = { x0, y0, x1, y1 } limits where the sprite's top left corner may be;
 * without it the whole image is searched, and half of the sprite may be outside
 * at either side. `top`: look also for one whose lower part is hidden.
 * `quick` is the share of the pairs a place needs to be looked at closely at
 * all, and `places` is how many of the most promising places are.
 */
export function findSprite(img, sprite, { area = null, tolerance = 30, quick = 0.57, need = 0.5, max = 3, places = 6, top = false } = {}) {
  const rough = roughly(img, sprite, { area, quick, top });
  if (!rough.length) return [];
  rough.sort((a, b) => a.miss - b.miss);
  return closely(img, sprite, rough.slice(0, places), { tolerance, need }).slice(0, max);
}

/**
 * The same for a thing of which only one of many pictures (`sprites`) is on
 * screen, and that may be mostly hidden. The quick pass is another one here:
 * with most of it hidden, too few pairs of points are left to go by, but the
 * safe points that do show still have their own colour. So for every picture,
 * at every place in its `area` (a function: sprite -> where), it is counted
 * how many do; the `places` with the most are looked at closely. Returns the
 * best as { hit, which }, or null. Only in its own colours: with changed ones
 * (see scoreOf) so little of it would never be enough.
 */
export function findAny(img, sprites, { area, tolerance = 30, need = 0.4, places = 40, least = 0.25 }) {
  const { width: W, height: H, data } = img, all = [];
  sprites.forEach(({ w, h, step, safe: { n, xy, rgb } }, which) => {
    const box = area(sprites[which]), aside = Math.floor(w * 0.48);
    const x0 = Math.max(-aside, Math.floor(box.x0)), x1 = Math.min(W - w + aside, Math.ceil(box.x1));
    const y0 = Math.max(0, Math.floor(box.y0)), y1 = Math.min(H - h, Math.ceil(box.y1));
    const allow = n - Math.ceil(n * least);
    for (let y = y0; y <= y1; y += step) {
      for (let x = x0; x <= x1; x += step) {
        let miss = 0;
        for (let i = 0; i < n && miss <= allow; i++) {
          const xx = x + xy[i * 2], p = ((y + xy[i * 2 + 1]) * W + xx) * 4;
          if (xx < 0 || xx >= W || Math.abs(data[p] - rgb[i * 3]) > tolerance || Math.abs(data[p + 1] - rgb[i * 3 + 1]) > tolerance || Math.abs(data[p + 2] - rgb[i * 3 + 2]) > tolerance) miss += 1;
        }
        if (miss <= allow) all.push({ x, y, miss: miss / n, which });
      }
    }
  });
  all.sort((a, b) => a.miss - b.miss);
  const bySprite = new Map();
  for (const r of all.slice(0, places)) bySprite.set(r.which, [...(bySprite.get(r.which) ?? []), r]);
  let best = null;
  for (const [which, list] of bySprite) {
    const hit = closely(img, sprites[which], list, { tolerance, need, tones: false })[0];
    if (hit && (!best || hit.score > best.hit.score)) best = { hit, which };
  }
  return best;
}

/** The quick pass of findSprite: the places worth a closer look, { x, y, miss }. */
function roughly(img, { w, h, step, pairs }, { area, quick, top }) {
  const { width: W, height: H } = img;
  const gray = (img.gray ??= toGray(img)); // kept with the image: many sprites are looked for in one
  const aside = Math.floor(w * 0.48);
  const limit = { x0: Math.max(-aside, Math.floor(area?.x0 ?? -aside)), y0: Math.max(0, Math.floor(area?.y0 ?? 0)), x1: Math.min(W - w + aside, Math.ceil(area?.x1 ?? W)), y1: Math.min(H - h, Math.ceil(area?.y1 ?? H)) };
  const rough = [];
  scan(gray, pairs.all, step, Math.max(0, limit.x0), limit.y0, Math.min(W - w, limit.x1), limit.y1, quick, rough);
  if (limit.x0 < 0) scan(gray, pairs.right, step, limit.x0, limit.y0, Math.min(-1, limit.x1), limit.y1, quick + 0.13, rough);
  if (limit.x1 > W - w) scan(gray, pairs.left, step, Math.max(W - w + 1, limit.x0), limit.y0, limit.x1, limit.y1, quick + 0.13, rough);
  if (top) scan(gray, pairs.top, step, Math.max(0, limit.x0), limit.y0, Math.min(W - w, limit.x1), limit.y1, quick + 0.16, rough);
  return rough;
}

/** The close look of findSprite at some places: the ones where the sprite is, best first. */
function closely(img, { w, h, step, safe, fine, thin, cells }, places, { tolerance, need, tones = true }) {
  const { width: W, height: H, data } = img;
  const reach = Math.ceil(step / 2) + 1;
  const found = [];
  // The most promising places are looked at closely. Neighbouring grid points
  // of one place are each looked at: the true place is near only one.
  for (const r of places) {
    let best = null;
    const look = (x, y, tables) => {
      const share = shareAt(data, W, H, x, y, thin, tolerance, tables, best?.share ?? 0.25);
      if (share > (best?.share ?? 0)) best = { x, y, share, tables };
    };
    const around = (tables) => { for (let dy = 1 - reach; dy <= reach; dy += 2) for (let dx = 1 - reach; dx <= reach; dx += 2) look(r.x + dx, r.y + dy, tables); };
    around(AS_IS);
    const tone = !tones || best?.share >= 0.6 ? null : toneAt(data, W, H, r.x, r.y, safe); // in its own colours it is hardly there: in others, perhaps
    if (tone) around(tone);
    if (!best || best.share < need * HOPELESS) continue;
    const { tables } = best;
    let off = Infinity;
    for (let moved = true, steps = 0; moved && steps < 4; steps++) { // to the exact place, a pixel at a time
      moved = false;
      const { x, y } = best;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const here = farOff(data, W, H, x + dx, y + dy, thin, tables);
          if (here >= off) continue;
          off = here;
          moved = Boolean(dx || dy) || moved;
          Object.assign(best, { x: x + dx, y: y + dy });
        }
      }
    }
    const full = judge(data, W, H, best.x, best.y, fine, cells, tolerance, tables);
    const got = { x: best.x, y: best.y, w, h, share: full.share, score: scoreOf(full, tables !== AS_IS), off: off / thin.n };
    if (got.score < need) continue;
    const same = found.findIndex((f) => Math.abs(f.x - got.x) < w * 0.5 && Math.abs(f.y - got.y) < h * 0.5); // the same one again
    if (same < 0) found.push(got);
    else if (got.score > found[same].score) found[same] = got;
  }
  return found.sort((a, b) => b.score - a.score);
}
