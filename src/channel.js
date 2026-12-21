// The channel number. The game shows it on its login page (see loginGrid below) and in its "change channel" window,
// a grid of small cells: pale ones, a grey one (the channel you are on) and a
// blue one (the one that is chosen in the window). In Classic World the cells
// are neutral grey (177) with white labels, the one you are on dark grey (106)
// with a small arrow, and the chosen one the same blue (2026-12-21 pictures). This file finds the grid
// on the shared picture by the cells' colours and works out the number, from
// the label in the cell ("CH.7") or, without the game's pictures, from the
// cell's place in the grid. Plain arithmetic on pixels, no DOM.

import { findBlobs } from "./vision.js";

const CELL = { w: 68, h: 20 }; // game pixels
const MOST = 99;

/**
 * The worlds of Classic World, with how many channels each has (December 2026:
 * Windia 40, Zenith 10). The window's title says the world's name, but its
 * letters are not read: the size of the grid tells the two apart. When a world
 * is added or grows, this list has to follow.
 */
export const WORLDS = [{ name: "Zenith", channels: 10 }, { name: "Windia", channels: 40 }];

/** The world of a grid: the smallest one with as many channels as the grid shows. */
export function gameWorld(grid) {
  const most = Math.max(...grid.cells.map((c) => c.row * grid.cols + c.col + 1));
  return (WORLDS.find((w) => w.channels >= most) ?? WORLDS.at(-1)).name;
}

/** What a colour can be a part of: 1 a pale cell, 2 the grey one, 3 the blue one, 0 nothing. */
const flat = (r, g, b, most) => Math.abs(r - g) <= most && Math.abs(g - b) <= most;
const kindOf = (r, g, b) => (r >= 196 && g >= 194 && g <= 246 && b >= 176 && b <= 242 && r - b >= -4 && r - b <= 44 && r >= g - 20 ? 1
  : r >= 164 && r <= 192 && flat(r, g, b, 6) ? 1 // Classic World
  : r >= 96 && r <= 156 && flat(r, g, b, 8) ? 2
    : r <= 84 && g >= 132 && g <= 204 && b >= 180 && b <= 248 && b - g >= 20 ? 3 : 0);

/** The grid of the channel window: { cells: [{ x, y, w, h, kind, row, col }], cols, unit }, or null when the window is not open. */
export function channelGrid(img) {
  const { width: W, height: H, data } = img;
  // A quick look first, at every second pixel of every other row (Classic World leaves only 2 pixels
  // between two cells, so a coarser look would run them together): three or more pale stretches in a row,
  // each as long as a cell, of the same length and close one after the other. Only the tightest bunch of
  // such rows is looked into, so a wide pale wall, a floor or another window is not taken for cells.
  const hits = [];
  for (let y = 0; y < H; y += 2) {
    const runs = [];
    for (let x = 0, p = y * W * 4, calm = 0; x <= W; x += 2, p += 8) {
      if (x < W && kindOf(data[p], data[p + 1], data[p + 2]) === 1) { calm += 2; continue; }
      if (calm >= 36 && calm <= 240) runs.push({ from: x - calm, to: x, n: calm });
      calm = 0;
    }
    for (let i = 0, k = 0; i < runs.length; i = Math.max(i + 1, k)) {
      for (k = i + 1; k < runs.length && Math.abs(runs[k].n - runs[i].n) <= 8 && runs[k].from - runs[k - 1].to <= 24; k++);
      if (k - i >= 3) { hits.push({ y, from: runs[i].from, to: runs[k - 1].to }); break; }
    }
  }
  let area = { rows: 0 };
  for (let i = 0; i < hits.length;) {
    let k = i + 1;
    while (k < hits.length && hits[k].y - hits[k - 1].y <= 40) k++;
    const bunch = hits.slice(i, k);
    if (bunch.length > area.rows) area = { rows: bunch.length, y0: bunch[0].y, y1: bunch.at(-1).y, x0: Math.min(...bunch.map((h) => h.from)), x1: Math.max(...bunch.map((h) => h.to)) };
    i = k;
  }
  if (area.rows < 3) return null;
  // Every cell is one patch of its colour, with the label and the small arrow as holes in it.
  const X = Math.max(0, area.x0 - 300), Y = Math.max(0, area.y0 - 80), w0 = Math.min(W, area.x1 + 400) - X, h0 = Math.min(H, area.y1 + 100) - Y, cells = [];
  for (const kind of [1, 2, 3]) {
    const mask = new Uint8Array(w0 * h0);
    for (let y = 0, i = 0; y < h0; y++) for (let x = 0, p = ((y + Y) * W + X) * 4; x < w0; x++, p += 4, i++) mask[i] = kindOf(data[p], data[p + 1], data[p + 2]) === kind ? 1 : 0;
    for (const b of findBlobs(mask, w0, h0, 300)) if (b.w >= 40 && b.w <= 220 && b.w / b.h >= 2.6 && b.w / b.h <= 4.6 && b.area >= b.w * b.h * 0.45) cells.push({ ...b, x: b.x + X, y: b.y + Y, kind });
  }
  const pale = cells.filter((c) => c.kind === 1);
  const w = pale.map((c) => c.w).sort((a, b) => b - a).find((one, i, all) => all.filter((o) => Math.abs(o - one) <= one * 0.06 + 2).length >= 3); // the widest size that repeats
  if (!w) return null;
  const like = (c) => Math.abs(c.w - w) <= w * 0.08 + 2;
  const steps = (list, near) => { const out = []; for (const v of [...list].sort((a, b) => a - b)) if (!out.length || v - out.at(-1) > near) out.push(v); return out; };
  const even = (list) => list.slice(1).every((v, i) => Math.abs(v - list[i] - (list[1] - list[0])) <= 4);
  // The pale cells give the columns and the rows; a marked cell may be the only one of its row or column.
  const seen = pale.filter(like);
  const pitch = (list, near, least) => { const at = steps(list, near), gaps = at.slice(1).map((v, i) => v - at[i]); return { from: at[0], gap: gaps.length ? Math.min(...gaps) : least }; };
  const across = pitch(seen.map((c) => c.x), w * 0.5, 0), down = pitch(seen.map((c) => c.y), w * 0.12, 0);
  if (!across.gap || across.gap > w * 2) return null;
  const onGrid = (c) => {
    const col = (c.x - across.from) / across.gap, row = down.gap ? (c.y - down.from) / down.gap : 0;
    return Math.abs(col - Math.round(col)) * across.gap <= 5 && (down.gap ? Math.abs(row - Math.round(row)) * down.gap <= 5 : Math.abs(c.y - down.from) <= w * 0.9);
  };
  const marked = [];
  for (const c of cells.filter((one) => one.kind !== 1 && like(one) && onGrid(one)).sort((a, b) => b.area - a.area)) if (!marked.some((m) => Math.abs(m.x - c.x) <= 5 && Math.abs(m.y - c.y) <= w * 0.2)) marked.push(c);
  if (!marked.length || marked.length > 2 || marked.length === 2 && marked[0].kind === marked[1].kind) return null;
  const same = [...seen, ...marked], xs = steps(same.map((c) => c.x), w * 0.5), ys = steps(same.map((c) => c.y), w * 0.12);
  if (same.length < 4 || xs.length < 2 || !even(xs) || !even(ys)) return null;
  const place = (list, v) => list.reduce((best, one, i) => (Math.abs(one - v) < Math.abs(list[best] - v) ? i : best), 0);
  const grid = same.map(({ x, y, w: width, h, kind }) => ({ x, y, w: width, h, kind, col: place(xs, x), row: place(ys, y) }));
  return { cells: grid, cols: xs.length, unit: w / CELL.w };
}

/**
 * The labels "CH.1", "CH.2", … as brightness, ready to be compared.
 * `pictures`: RGBA pixels of the game's own labels, the first one is "CH.1".
 * Numbers with no picture of their own are put together from the digits.
 */
export function makeLabels(pictures, most = 60) {
  const BOX = { w: 28, h: 10 }, FROM = 15;
  const flat = (img) => { // how far each pixel is from the background, light or dark
    const out = { ink: new Float32Array(BOX.w * BOX.h), see: new Float32Array(BOX.w * BOX.h) };
    for (let y = 0; y < Math.min(BOX.h, img.height); y++) for (let x = 0; x < Math.min(BOX.w, img.width); x++) {
      const p = (y * img.width + x) * 4, i = y * BOX.w + x;
      out.see[i] = img.data[p + 3] / 255;
      out.ink[i] = (img.data[p] + img.data[p + 1] + img.data[p + 2]) / 3;
    }
    return out;
  };
  const labels = pictures.slice(0, most).map(flat);
  const piece = (to, at, from, x) => { for (let y = 0; y < BOX.h; y++) for (let i = 0; i < 5; i++) { const a = y * BOX.w + at + i, b = y * BOX.w + x + i; to.ink[a] = from.ink[b]; to.see[a] = from.see[b]; } };
  for (let n = labels.length + 1; labels.length >= 20 && n <= most; n++) {
    const one = { ink: Float32Array.from(labels[9].ink), see: Float32Array.from(labels[9].see) };
    const tens = Math.floor(n / 10), ones = n % 10;
    piece(one, FROM, tens <= 2 ? labels[tens * 10 - 1] : labels[tens - 1], FROM);
    piece(one, FROM + 5, labels[9 + ones], FROM + 5);
    labels.push(one);
  }
  return { ...BOX, from: FROM, list: labels };
}

/** How alike the label and the picture are with the label's corner at (x, y): -1..1. Only the columns from `c0` to `c1` are asked. */
function likeness(gray, W, H, label, box, x, y, unit, back, c0, c1) {
  let n = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0;
  for (let ly = 0; ly < box.h; ly++) for (let lx = c0; lx < c1; lx++) {
    const xx = Math.round(x + (lx + 0.5) * unit - 0.5), yy = Math.round(y + (ly + 0.5) * unit - 0.5);
    if (xx < 0 || yy < 0 || xx >= W || yy >= H) return -1;
    const i = ly * box.w + lx, a = gray[yy * W + xx], b = back + (label.ink[i] - back) * label.see[i];
    n += 1; sa += a; sb += b; aa += a * a; bb += b * b; ab += a * b;
  }
  const va = aa - (sa * sa) / n, vb = bb - (sb * sb) / n;
  return va < n * 40 || vb <= 0 ? -1 : (ab - (sa * sb) / n) / Math.sqrt(va * vb);
}

/** The number in a cell: { number, score, clear } (clear: how much less the next number fits), or null. */
export function readLabel(img, cell, labels, unit) {
  const { width: W, data } = img, w = cell.w, h = Math.round(cell.h + 2), gray = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = ((Math.min(img.height - 1, y + cell.y)) * W + x + cell.x) * 4;
    gray[y * w + x] = (data[p] + data[p + 1] + data[p + 2]) / 3;
  }
  const back = [...gray].sort((a, b) => a - b)[gray.length >> 1];
  let at = null;
  for (let y = -1; y <= h - (labels.h - 1) * unit; y++) for (let x = 0; x <= w - 20 * unit; x++) { // the letters "CH." first: they are in all of them
    const score = likeness(gray, w, h, labels.list[0], labels, x, y, unit, back, 1, labels.from - 1);
    if (score > (at?.score ?? 0.5)) at = { x, y, score };
  }
  if (!at) return null;
  const all = labels.list.map((label, i) => ({ number: i + 1, score: likeness(gray, w, h, label, labels, at.x, at.y, unit, back, labels.from, Math.min(labels.w, Math.floor((w - at.x) / unit))) })).sort((a, b) => b.score - a.score);
  return all[0].score >= 0.6 ? { number: all[0].number, score: all[0].score, clear: all[0].score - all[1].score } : null;
}

/** Whether the picture is black but for its edges: what the game shows for a moment while it moves to another channel. */
export function isDark(img) {
  const { width: W, height: H, data } = img;
  let n = 0, dark = 0;
  for (let y = Math.floor(H * 0.2); y < H * 0.8; y += 9) for (let x = Math.floor(W * 0.2); x < W * 0.8; x += 9) {
    const p = (y * W + x) * 4;
    n += 1;
    if (data[p] < 14 && data[p + 1] < 14 && data[p + 2] < 14) dark += 1;
  }
  return n > 0 && dark / n >= 0.985;
}

// ---------- The world and channel chosen on the way in ----------
// Before the game, Classic World shows its "Select a world/channel" page: a
// scroll with the world's name over a grid of orange cells, "CH.1" to "CH.40",
// eight a row. The cell under the mouse turns light, and the one that is
// clicked gets a dark red ring for a moment before the game connects
// (recorded 2026-12-21: cells 240,183,112, light 255,215,133, ring 166,52,19,
// a darker border and a light line between the cells).

const ORANGE = (r, g, b) => Math.abs(r - 240) <= 12 && Math.abs(g - 183) <= 13 && Math.abs(b - 112) <= 15;
const LIT = (r, g, b) => r >= 246 && Math.abs(g - 214) <= 9 && Math.abs(b - 134) <= 10;
const RING = (r, g, b) => r >= 90 && r - g >= 70 && r - b >= 70 && g <= 110;

/**
 * The login page's channel grid: { world, count, lit, chosen } or null.
 * lit: the number of the light cell (under the mouse), chosen: the one with
 * the red ring (clicked), each null when there is none.
 */
export function loginGrid(img) {
  const { width: W, height: H, data } = img;
  let n = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
  for (let y = 0; y < H; y += 4) for (let x = 0; x < W; x += 4) { // a quick look first
    const p = (y * W + x) * 4;
    if (ORANGE(data[p], data[p + 1], data[p + 2]) || LIT(data[p], data[p + 1], data[p + 2])) { n += 1; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  }
  if (n < 200) return null;
  x0 = Math.max(0, x0 - 4); y0 = Math.max(0, y0 - 4); x1 = Math.min(W - 1, x1 + 4); y1 = Math.min(H - 1, y1 + 4);
  const w = x1 - x0 + 1, h = y1 - y0 + 1, mask = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = ((y + y0) * W + x + x0) * 4;
    if (ORANGE(data[p], data[p + 1], data[p + 2])) mask[y * w + x] = 1; // not the light colour: shrunk, the light line between the cells turns it
  }
  const blobs = findBlobs(mask, w, h, 120).filter((b) => b.w >= 24 && b.w <= 240 && b.w / b.h >= 1.6 && b.w / b.h <= 4 && b.area >= b.w * b.h * 0.4);
  if (blobs.length < 8) return null;
  const mid = (list) => [...list].sort((a, b) => a - b)[list.length >> 1];
  const cw = mid(blobs.map((b) => b.w)), ch = mid(blobs.map((b) => b.h));
  const cells = blobs.filter((b) => Math.abs(b.w - cw) <= cw * 0.15 && Math.abs(b.h - ch) <= ch * 0.25);
  if (cells.length < 8) return null;
  // Rows by height, columns by the step between neighbours.
  const rows = [];
  for (const c of [...cells].sort((a, b) => a.y - b.y)) {
    const row = rows.find((r) => Math.abs(r[0].y - c.y) <= ch * 0.5);
    if (row) row.push(c); else rows.push([c]);
  }
  const steps = rows.flatMap((r) => r.sort((a, b) => a.x - b.x).slice(1).map((c, i) => c.x - r[i].x)).filter((d) => d <= cw * 1.4);
  if (!steps.length) return null;
  const step = mid(steps), left = Math.min(...cells.map((c) => c.x)), top = mid(rows[0].map((c) => c.y)), rowStep = rows.length > 1 ? (rows.at(-1)[0].y - top) / (rows.length - 1) : ch * 1.1;
  if (step < cw || step > cw * 1.3 || rowStep < ch || rowStep > ch * 1.5) return null;
  const placed = cells.map((c) => ({ ...c, col: Math.round((c.x - left) / step), row: Math.round((c.y - top) / rowStep) }));
  const cols = Math.max(...placed.map((c) => c.col)) + 1;
  if (cols !== 8 || placed.some((c) => Math.abs(c.x - left - c.col * step) > step * 0.2)) return null;
  const number = (c) => c.row * cols + c.col + 1;
  const count = Math.max(...placed.map(number));
  // The light cell, and the ringed one.
  const share = (c, test, padX = 0, padY = 0) => {
    let hit = 0;
    for (let y = Math.max(0, c.y + y0 - padY); y < Math.min(H, c.y + y0 + c.h + padY); y++) for (let x = Math.max(0, c.x + x0 - padX); x < Math.min(W, c.x + x0 + c.w + padX); x++) {
      const p = (y * W + x) * 4;
      if (test(data[p], data[p + 1], data[p + 2])) hit += 1;
    }
    return hit / (c.w * c.h);
  };
  // Every place of the grid, also a cell that the mouse covers (and so was not found above).
  const all = [];
  for (let k = 0; k < count; k++) all.push({ x: Math.round(left + (k % cols) * step), y: Math.round(top + Math.floor(k / cols) * rowStep), w: cw, h: ch, number: k + 1 });
  const lit = all.map((c) => ({ c, lit: share(c, LIT), plain: share(c, ORANGE) })).filter((o) => o.lit > o.plain).sort((a, b) => b.lit - a.lit)[0]?.c;
  const rings = all.map((c) => ({ c, ring: share(c, RING, Math.round(c.w * 0.2), Math.round(c.h * 0.4)) })).sort((a, b) => b.ring - a.ring);
  const chosen = rings[0].ring >= 0.08 ? rings[0].c : null;
  return { world: gameWorld({ cols, cells: placed }), count, lit: lit?.number ?? null, chosen: chosen?.number ?? null };
}

/**
 * Follows the channel window: push(img, now) returns { number, sure } when
 * something was learned, or null. When another channel was chosen and the
 * window closed, the number changes once the screen went black for the move;
 * until then nobody knows whether it was "change" or "cancel", so what was
 * known is no longer sure: { number: null, sure: false }.
 */
export class ChannelWatch {
  constructor() { Object.assign(this, { labels: null, open: null, next: null, last: null, missing: 0, ringed: null }); }

  /** The number of a cell: its place in the grid, corrected by what the labels around say (the list may be scrolled, or begin elsewhere). */
  number(img, grid, cell) {
    const place = (c) => c.row * grid.cols + c.col + 1;
    let number = place(cell);
    if (this.labels?.list.length) {
      const key = `${grid.cells.length},${grid.cells[0].x},${grid.cells[0].y}`;
      if (this.shift?.key !== key) { // worked out once for a window
        const votes = new Map(), asked = grid.cells.slice(0, 9);
        for (const c of asked) { const read = readLabel(img, c, this.labels, grid.unit); if (read) votes.set(read.number - place(c), (votes.get(read.number - place(c)) ?? 0) + 1); }
        const [by, n] = [...votes].sort((a, b) => b[1] - a[1])[0] ?? [0, 0];
        this.shift = { key, by, agreed: n >= asked.length * 0.5, read: votes.size > 0 };
      }
      if (this.shift.agreed) number += this.shift.by;
      else if (this.shift.read) { const own = readLabel(img, cell, this.labels, grid.unit); if (own && own.clear >= 0.08) number = own.number; } // the cells go in another order
    }
    return number >= 1 && number <= MOST ? number : null;
  }

  push(img, now) {
    const grid = channelGrid(img);
    const login = grid ? null : loginGrid(img);
    if (login) { // the way in: the clicked cell is the channel, and the grid's size tells the world
      if (!login.chosen) return null;
      const key = `${login.world} ${login.chosen}`, again = this.ringed?.key === key && now - this.ringed.at < 30000;
      this.ringed = { key, at: now };
      if (again) return null; // the ring of the same click, seen once more
      Object.assign(this, { open: null, next: null, last: null });
      return { number: login.chosen, world: login.world, sure: true };
    }
    if (!grid) {
      if (this.open && (this.missing += 1) >= 2) { // it was closed
        const { here, chosen, world } = this.open;
        this.open = null;
        if (chosen && chosen !== here) { this.next = { number: chosen, world, until: now + 15000 }; return { number: null, sure: false }; }
      }
      if (this.next && now < this.next.until && isDark(img)) { const { number, world } = this.next; this.next = null; return { number, world, sure: true }; }
      if (this.next && now >= this.next.until) this.next = null;
      return null;
    }
    this.missing = 0;
    const grey = grid.cells.find((c) => c.kind === 2), blue = grid.cells.find((c) => c.kind === 3);
    const chosen = blue ? this.number(img, grid, blue) : null;
    const here = grey ? this.number(img, grid, grey) : this.open?.here ?? chosen; // the window opens on the channel you are on
    if (here === null) return null;
    const agree = this.last === here; // twice in a row
    this.last = here;
    if (!agree) return null;
    this.next = null;
    const world = gameWorld(grid), told = this.open?.here === here && this.open.world === world;
    this.open = { here, chosen: chosen ?? here, world };
    return told ? null : { number: here, world, sure: true };
  }
}

/** Gets the pictures of the labels, a few at a time. `json(url)` and `image(url)` as in looks.js; `read(image)` gives the pixels. */
export async function labelPictures({ json, image, read }, count = 30) {
  const out = [];
  for (let i = 0; i < count; i += 5) {
    out.push(...await Promise.all(Array.from({ length: Math.min(5, count - i) }, async (_, k) => {
      const { value } = await json(`https://maplestory.io/api/wz/GMS/83/UI/UIWindow.img/Channel/ch/${i + k}`);
      if (!/^[A-Za-z0-9+/=]+$/.test(value ?? "")) throw new Error("no label");
      return read(await image(`data:image/png;base64,${value}`));
    })));
  }
  return out;
}
