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
  // The patch may have thin arms of the same colour (a frame around a picture
  // below the panel). Keep only the tallest run of rows with a real share of this colour (letters on the panel hide part of it).
  let best = null, run = null;
  for (let y = blob.y; y <= blob.y + blob.h; y++) {
    let hits = 0;
    if (y < blob.y + blob.h) for (let x = blob.x; x < blob.x + blob.w; x++) hits += mask[y * w + x];
    if (hits >= blob.w * 0.15) run = run ? { y: run.y, h: run.h + 1 } : { y, h: 1 };
    else { if (run && (!best || run.h > best.h)) best = run; run = null; }
  }
  return best ? { x: blob.x, y: best.y, w: blob.w, h: best.h } : null;
}

/**
 * Does the thing in `box` carry a name tag: a line of small white letters on
 * a dark strip, at its bottom? Players have one under their feet; monsters do
 * not. `img` is RGBA; `box` is in its pixels. `unit` is the height of one
 * game pixel in image pixels (1 when the game is shown at its own size).
 * A row "reads as text" when it crosses many thin white strokes with dark
 * between them. A tag is several such rows in a row, low on the thing, and
 * short next to it (a monster with white stripes all over is not a tag).
 */
export function hasNameTag(img, box, unit = 1) {
  const { width: W, height: H, data } = img;
  const x0 = Math.max(0, Math.floor(box.x)), x1 = Math.min(W, Math.ceil(box.x + box.w));
  const yTop = Math.max(0, Math.floor(box.y)), yEnd = Math.min(H, Math.ceil(box.y + box.h));
  const from = Math.floor(yTop + (yEnd - yTop) * 0.45);
  const maxStroke = Math.max(3, Math.round(4 * unit));
  const texty = (y) => {
    let strokes = 0, run = 0, darkBefore = false, lastDark = -99;
    for (let x = x0, p = (y * W + x0) * 4; x < x1; x++, p += 4) {
      const low = Math.min(data[p], data[p + 1], data[p + 2]);
      const high = Math.max(data[p], data[p + 1], data[p + 2]);
      if (low >= 185) {
        if (!run) darkBefore = x - lastDark <= 2;
        run += 1;
      } else {
        if (run && run <= maxStroke && darkBefore && high <= 110) strokes += 1; // white stroke with dark on both sides
        run = 0;
        if (high <= 110) lastDark = x;
      }
    }
    return strokes >= 5;
  };
  const need = Math.max(3, Math.round(3 * unit));
  let streak = 0, tallest = 0, rows = 0;
  for (let y = from; y < yEnd; y++) {
    if (texty(y)) { streak += 1; rows += 1; tallest = Math.max(tallest, streak); } else streak = 0;
  }
  return tallest >= need && rows <= (yEnd - yTop) * 0.4;
}

// ---------- Looking a known picture up in the frame ----------
// A monster's own picture (its sprite, with see-through parts around it) is
// searched for in the frame as it is: the same colours in the same places.
// That tells a boss from a pile of small monsters that is merely as big.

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

/**
 * A picture with see-through parts, made ready for findSprite. `img` is RGBA.
 * Three sets of points are kept, each with its colour:
 *  - `fine`: the solid pixels on a 2-pixel grid, sorted from dark to bright:
 *    the full comparison. They are judged as three groups of equal size (the
 *    dark, the middle and the bright third), and each group has to be found.
 *    A plain wall has one brightness: it can pass for one third of a monster,
 *    never for all three.
 *  - `thin`: a few hundred of the fine points, evenly taken from dark to
 *    bright: enough to tell which of a few neighbouring places fits best.
 *  - `safe`: solid points whose surroundings, `reach` pixels each way, are
 *    solid and nearly one colour. A search that moves `step` pixels at a time
 *    is never more than `reach` away from the true place, and there these
 *    points still land on their colour: the quick first pass. They are spread
 *    over the picture and put in a mixed order, so a wrong place fails early.
 * A picture too detailed for the asked step gets a smaller one. Returns null
 * when the picture has too little to go by.
 */
export function makeSprite(img, { step = 4, flat = 30, most = 72 } = {}) {
  const { width: w, height: h, data } = img;
  const points = []; // [brightness, x, y] of the solid pixels on the grid
  let solid = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = (y * w + x) * 4;
      if (data[p + 3] < 250) continue;
      solid += 1;
      if (x % 2 === 0 && y % 2 === 0) points.push([data[p] * 2 + data[p + 1] * 5 + data[p + 2], x, y]);
    }
  }
  if (solid < 120 || points.length < 60) return null;
  points.sort((a, b) => a[0] - b[0] || a[2] - b[2] || a[1] - b[1]);

  let safe = [];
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
    safe = [...best.values()].map(([, x, y]) => [x, y]);
    if (safe.length >= 24 || step === 1) break;
  }
  if (safe.length < 12) return null;
  // A fixed mixed order (the same every time, so results repeat).
  let seed = 12345;
  const rand = () => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  for (let i = safe.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [safe[i], safe[j]] = [safe[j], safe[i]]; }
  safe = safe.slice(0, most);

  const pack = (list) => {
    const xy = new Int16Array(list.length * 2), rgb = new Uint8Array(list.length * 3);
    list.forEach(([x, y], i) => {
      const p = (y * w + x) * 4;
      xy[i * 2] = x; xy[i * 2 + 1] = y;
      rgb[i * 3] = data[p]; rgb[i * 3 + 1] = data[p + 1]; rgb[i * 3 + 2] = data[p + 2];
    });
    return { n: list.length, xy, rgb };
  };
  const fine = points.map(([, x, y]) => [x, y]);
  const every = Math.max(1, Math.round(fine.length / 320));
  return { w, h, step, solid, fine: pack(fine), thin: pack(fine.filter((_, i) => i % every === 0)), safe: pack(safe) };
}

/**
 * How much of a set of a sprite's points (`fine` or `thin`) the image has at
 * (x, y): { share, low }, both 0..1; `low` is the worst of the three
 * brightness groups. null as soon as `least` is out of reach.
 */
function shareAt(data, W, x, y, set, tolerance, least) {
  const { n, xy, rgb } = set;
  const allow = n - Math.ceil(n * least);
  const third = Math.ceil(n / 3);
  const missed = [0, 0, 0];
  let miss = 0;
  for (let i = 0; i < n; i++) {
    const p = ((y + xy[i * 2 + 1]) * W + x + xy[i * 2]) * 4;
    const dr = data[p] - rgb[i * 3], dg = data[p + 1] - rgb[i * 3 + 1], db = data[p + 2] - rgb[i * 3 + 2];
    if (dr > tolerance || dr < -tolerance || dg > tolerance || dg < -tolerance || db > tolerance || db < -tolerance) {
      if (++miss > allow) return null;
      missed[i < third ? 0 : i < 2 * third ? 1 : 2] += 1;
    }
  }
  const sizes = [third, Math.min(third, n - third), n - 2 * third];
  let low = 1;
  for (let g = 0; g < 3; g++) if (sizes[g] > 0) low = Math.min(low, 1 - missed[g] / sizes[g]);
  return { share: 1 - miss / n, low };
}

/**
 * Finds a prepared sprite in an RGBA image: [{ x, y, w, h, share, low }],
 * best first. `share` is the part of the sprite's pixels found in place,
 * 0..1; a place counts from `need`, and only when each brightness group (see
 * makeSprite) is found from `each` (`low` is the worst group's share).
 * Something in front of the sprite (another character, a number floating over
 * it) hides part of it and lowers the share, so `need` leaves room for that. `area` = { x0, y0, x1, y1 } limits
 * where the sprite's top left corner may be (all of the image by default).
 * `quick` is the share of the safe points a place needs to be looked at
 * closely at all, and `places` is how many of the most promising places are
 * looked at closely.
 */
export function findSprite(img, sprite, { area = null, tolerance = 36, quick = 0.5, need = 0.6, each = 0.4, max = 3, places = 8 } = {}) {
  const { width: W, height: H, data } = img;
  const { w, h, step, safe, fine, thin } = sprite;
  const x0 = Math.max(0, Math.floor(area?.x0 ?? 0)), y0 = Math.max(0, Math.floor(area?.y0 ?? 0));
  const x1 = Math.min(W - w, Math.ceil(area?.x1 ?? W)), y1 = Math.min(H - h, Math.ceil(area?.y1 ?? H));
  if (x1 < x0 || y1 < y0) return [];
  const m = safe.n;
  const off = new Int32Array(m); // where each safe point is, from the top left corner, in this image's data
  for (let i = 0; i < m; i++) off[i] = (safe.xy[i * 2 + 1] * W + safe.xy[i * 2]) * 4;
  const rgb = safe.rgb;
  const allow = m - Math.ceil(m * quick);
  const early = Math.min(m, 8), earlyMiss = Math.min(allow + 1, 6); // six of the first eight wrong: not here
  const rough = [];
  for (let y = y0; y <= y1; y += step) {
    for (let x = x0; x <= x1; x += step) {
      const base = (y * W + x) * 4;
      let miss = 0, i = 0;
      for (; i < m; i++) {
        const p = base + off[i];
        const dr = data[p] - rgb[i * 3], dg = data[p + 1] - rgb[i * 3 + 1], db = data[p + 2] - rgb[i * 3 + 2];
        if (dr > tolerance || dr < -tolerance || dg > tolerance || dg < -tolerance || db > tolerance || db < -tolerance) {
          miss += 1;
          if (miss > allow || (i < early && miss >= earlyMiss)) break;
        }
      }
      if (i === m) rough.push({ x, y, miss });
    }
  }
  if (!rough.length) return [];
  rough.sort((a, b) => a.miss - b.miss);
  const reach = Math.ceil(step / 2) + 1;
  const loose = Math.max(0.2, need - 0.12); // the thin points only choose the place; the fine ones decide
  const found = [];
  // The most promising places are looked at closely. Neighbouring grid points
  // of one place are each looked at: the true place is near only one.
  for (const r of rough.slice(0, places)) {
    let best = null;
    for (let dy = -reach; dy <= reach; dy++) {
      for (let dx = -reach; dx <= reach; dx++) {
        const x = r.x + dx, y = r.y + dy;
        if (x < 0 || y < 0 || x > W - w || y > H - h) continue;
        const got = shareAt(data, W, x, y, thin, tolerance, best ? Math.max(loose, best.share) : loose);
        if (got && (!best || got.share > best.share)) best = { x, y, share: got.share };
      }
    }
    if (!best) continue;
    const full = shareAt(data, W, best.x, best.y, fine, tolerance, need);
    if (!full || full.low < each) continue;
    const same = found.findIndex((f) => Math.abs(f.x - best.x) < w * 0.5 && Math.abs(f.y - best.y) < h * 0.5); // the same one again
    if (same < 0) found.push({ x: best.x, y: best.y, w, h, share: full.share, low: full.low });
    else if (full.share > found[same].share) Object.assign(found[same], { x: best.x, y: best.y, share: full.share, low: full.low });
  }
  return found.sort((a, b) => b.share - a.share).slice(0, max);
}
