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
