// Players on the screen: which letters are a name tag under somebody's feet,
// and who came and went. No browser needed: the reading of the letters is
// done elsewhere (names.js) and told to the Roster.

const WHITE = 135, DARK = 125, STEP = 45; // the letters (their edges are soft), what is between them, and the least difference of the two
const SOFT = 165; // between two letters that nearly touch it does not get really dark
const TINT = 42; // white letters have hardly any colour: a yellow rock or line of the chat does
const LONGEST = 112; // game pixels: a name has 12 letters at most; a line of the chat is longer
const STILL = 3; // how many times a long line has to be seen at one place before it is the chat's
const REMEMBER = 60000; // milliseconds such a line is remembered for

/**
 * The groups of narrow white strokes in one row of pixels, from x0 to x1:
 * [{ x0, x1, n, dark }]. `row` is where the row begins in `data`. Along the
 * row the brightness goes up and down; a stroke is a narrow white top between
 * two dark places.
 */
function strokesIn(data, row, x0, x1, stroke, space) {
  const groups = [];
  let group = null, low = 999, top = 0, start = 0, up = false;
  for (let x = x0, p = row + x0 * 4; x < x1; x++, p += 4) {
    const r = data[p], g = data[p + 1], b = data[p + 2];
    const min = r < g ? (r < b ? r : b) : g < b ? g : b, max = r > g ? (r > b ? r : b) : g > b ? g : b;
    if (!up) {
      if (max < low) low = max;
      if (min >= WHITE && min >= low + STEP && max - min <= TINT) { if (low <= SOFT) { up = true; top = min; start = x; } else low = 999; }
      else if (max > DARK && low !== 999 && min < WHITE && max - min > TINT) low = Math.min(999, low + 25); // the dark place is behind, in something coloured
      continue;
    }
    if (min > top) top = min;
    if (max > SOFT || max > top - STEP) { if (x - start > stroke) { up = false; low = 999; } continue; } // too wide for a letter
    if (group && x - group.x1 <= space) { group.x1 = x; group.n += 1; } else groups.push(group = { x0: start, x1: x, n: 1, dark: 0 });
    if (max <= DARK || data[p + 4] <= DARK) group.dark += 1;
    up = false;
    low = max;
  }
  return groups;
}

/**
 * The lines of small white letters on a dark strip whose middle is in `box`:
 * [{ x, y, w, h }], top to bottom. `img` is RGBA; `unit` is the size of one
 * game pixel in it. The letters are followed past the sides of the box, so a
 * long line is seen in its full length.
 * A row of pixels belongs to a line when it crosses many thin white strokes
 * with dark between them; a line is several such rows, and not too many: a
 * monster with white stripes all over is not a text.
 */
export function textLines(img, box, unit = 1) {
  const { width: W, height: H, data } = img;
  const left = Math.max(0, Math.floor(box.x)), right = Math.min(W, Math.ceil(box.x + box.w));
  const x0 = Math.max(0, Math.floor(left - LONGEST * unit)), x1 = Math.min(W, Math.ceil(right + LONGEST * unit));
  const yTop = Math.max(0, Math.floor(box.y)), yEnd = Math.min(H, Math.ceil(box.y + box.h));
  const stroke = Math.max(3, Math.round(4 * unit)), space = Math.max(8, 9 * unit);
  const open = [], done = [];
  const close = (line) => { open.splice(open.indexOf(line), 1); done.push(line); };
  for (let y = yTop; y < yEnd; y++) {
    const groups = strokesIn(data, y * W * 4, x0, x1, stroke, space);
    for (const g of groups) {
      if (g.n < 4 || g.dark < 3) continue;
      const line = open.find((l) => l.y1 >= y - 2 && l.y1 < y && Math.min(l.x1, g.x1) - Math.max(l.x0, g.x0) >= 0.5 * Math.min(l.x1 - l.x0, g.x1 - g.x0));
      if (line) Object.assign(line, { x0: Math.min(line.x0, g.x0), x1: Math.max(line.x1, g.x1), y1: y, rows: line.rows + 1 });
      else open.push({ x0: g.x0, x1: g.x1, y0: y, y1: y, rows: 1 });
    }
    for (const line of [...open]) if (line.y1 < y - 1) close(line); // one row of a line may be unclear
  }
  for (const line of [...open]) close(line);
  const least = Math.max(3, Math.round(3 * unit)), most = 16 * unit;
  return done
    .map((l) => ({ x: l.x0, y: l.y0, w: l.x1 - l.x0, h: l.y1 - l.y0 + 1, rows: l.rows }))
    .filter((l) => l.rows >= least && l.h <= most && l.x + l.w / 2 >= left && l.x + l.w / 2 <= right)
    .map(({ x, y, w, h }) => ({ x, y, w, h }))
    .sort((a, b) => a.y - b.y);
}

/** Whether the text goes on past an end of the line: then it is a piece of a longer one. */
export function goesOn(img, line, unit) {
  const { width: W, data } = img, stroke = Math.max(3, Math.round(4 * unit)), space = Math.max(8, 9 * unit), far = 30 * unit;
  return [[line.x - far, line.x - 2], [line.x + line.w + 2, line.x + line.w + far]].some(([from, to]) => {
    const x0 = Math.max(0, Math.round(from)), x1 = Math.min(W, Math.round(to));
    if (x1 - x0 < 8 * unit) return false;
    let rows = 0;
    for (let y = line.y; y < line.y + line.h; y++) if (strokesIn(data, y * W * 4, x0, x1, stroke, space).some((g) => g.n >= 2)) rows += 1;
    return rows >= Math.max(3, line.h * 0.45);
  });
}

const isWhite = (data, p) => data[p] >= WHITE && data[p + 1] >= WHITE && data[p + 2] >= WHITE && Math.max(data[p], data[p + 1], data[p + 2]) - Math.min(data[p], data[p + 1], data[p + 2]) <= TINT;
const covers = (a, b) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));

/**
 * Tells name tags from the other small white letters of the game: the chat,
 * its tabs, notices. Those stay where they are while monsters walk behind
 * them, and then they hang under the monster just like a name.
 *  - A name is short. A longer line is the chat's, also when only a piece of
 *    it can be made out, and so is whatever stands in its row or begins at the
 *    same left edge near it, for a while.
 *  - A name moves with its player. Letters that were already there while
 *    nothing stood at that place (`ink`) belong to the screen.
 *  - A name has somebody standing on it.
 */
export class TagWatch {
  constructor() { Object.assign(this, { ink: null, lines: [] }); }

  /** Writes down the letters that stand on the still background. `still(x, y)`: nothing is in front of the background at this pixel. */
  learn(img, still) {
    const { width: W, height: H, data } = img;
    if (!this.ink || this.ink.length !== W * H) this.ink = new Uint8Array(W * H);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const white = isWhite(data, i * 4);
      if (white !== Boolean(this.ink[i]) && still(x, y)) this.ink[i] = white ? 1 : 0;
    }
  }

  /** How much of the line's white was already there: 0..1. */
  old(img, line) {
    if (!this.ink) return 0;
    const { width: W, data } = img;
    let white = 0, before = 0;
    for (let y = line.y; y < line.y + line.h; y++) for (let x = line.x; x < line.x + line.w; x++) {
      const i = y * W + x;
      if (!isWhite(data, i * 4)) continue;
      white += 1;
      before += this.ink[i];
    }
    return white ? before / white : 0;
  }

  /**
   * The name tags under the things in `boxes` (in the pixels of `img`, with
   * the room under their feet): [{ x, y, w, h, boxes: the indexes }].
   * `body(line)`: how much of the place above the line something stands in,
   * 0..1, or null when that place is outside the picture.
   */
  find(img, boxes, unit, now, body) {
    const tags = [];
    this.lines = this.lines.filter((l) => now - l.at < (l.n >= STILL ? REMEMBER : 3000));
    const chat = this.lines.filter((l) => l.n >= STILL);
    boxes.forEach((box, index) => {
      const low = { x: box.x, y: box.y + box.h * 0.35, w: box.w, h: box.h * 0.65 }, lines = textLines(img, low, unit); // a name is at the feet
      for (const line of lines) {
        if (line.w > LONGEST * unit || goesOn(img, line, unit)) { // two names side by side look like this too, but they do not stay
          const same = this.lines.find((l) => Math.abs(l.y - line.y) <= 2 * unit && Math.abs(l.x - line.x) <= 2 * unit && Math.abs(l.w - line.w) <= 4 * unit);
          if (!same) this.lines.push({ ...line, at: now, n: 1 }); else if (same.at !== now) Object.assign(same, { at: now, n: same.n + 1 });
          continue;
        }
        if (line.w < 14 * unit || line.x <= 3 * unit || line.x + line.w >= img.width - 3 * unit) continue; // cut off by the edge of the area: not a whole name
        if (lines.some((l) => line.y - l.y >= 8 * unit && line.y - l.y < 24 * unit && Math.min(l.x + l.w, line.x + line.w) > Math.max(l.x, line.x))) continue; // the guild, under the name
        if (chat.some((l) => (Math.abs(l.x - line.x) <= 4 * unit && Math.abs(l.y - line.y) <= 100 * unit) || (Math.abs(l.y - line.y) <= 3 * unit && line.x + line.w / 2 >= l.x - 12 * unit && line.x + line.w / 2 <= l.x + l.w + 12 * unit))) continue;
        if (this.old(img, line) >= 0.5) continue;
        const above = body?.(line);
        if (above !== null && above !== undefined && above < 0.12) continue;
        const same = tags.find((t) => covers(t, line) > 0);
        if (same) same.boxes.push(index); else tags.push({ ...line, boxes: [index] });
      }
    });
    return tags;
  }
}

const STAY = 5; // checks in a row before somebody is said to have come: a passing overlap is nobody
const GONE = 5000; // milliseconds out of sight before they are said to have left: names cover each other all the time
const BACK = 60000; // the same name again within this time: the same visit
const READS = 8; // how many times a name is tried

/** The letters of a name, out of what was read; "" when it is no name. Names of the game have 4 to 12 letters and digits. */
export function asName(text) {
  const words = String(text).split(/\s+/).map((w) => w.replace(/[^A-Za-z0-9]/g, "")).filter(Boolean);
  const name = words.join("");
  return words.length <= 2 && name.length >= 4 && name.length <= 12 ? name : "";
}

/** Who is on the screen. `update` takes the tags of one check and tells who came and who left. */
export class Roster {
  constructor() { Object.assign(this, { people: [], visits: [], serial: 0 }); }

  /** tags: [{ x, y, w, h }]; unit: the size of one game pixel. Returns { came: [visit], left: [visit] }. */
  update(tags, now, unit = 1) {
    const free = [...tags], came = [], left = [];
    const pairs = this.people.flatMap((one) => tags.map((tag) => {
      const dx = Math.abs(tag.x + tag.w / 2 - one.tag.x - one.tag.w / 2), dy = Math.abs(tag.y - one.tag.y);
      const reach = (40 + Math.min(80, (now - one.last) / 10)) * unit; // a step or a jump since the last check
      return { one, tag, off: Math.hypot(dx, dy) + Math.abs(tag.w - one.tag.w) * 2, near: Math.hypot(dx, dy) <= reach && Math.abs(tag.w - one.tag.w) <= 12 * unit }; // a name keeps its length: two who pass each other do not swap
    })).filter((p) => p.near).sort((a, b) => a.off - b.off);
    const met = new Set();
    for (const { one, tag } of pairs) {
      if (met.has(one) || !free.includes(tag)) continue;
      met.add(one);
      free.splice(free.indexOf(tag), 1);
      Object.assign(one, { tag, last: now, seen: one.seen + 1 });
    }
    for (const tag of free) { const one = { tag, seen: 1, last: now, first: now, reads: 0, votes: new Map(), visit: null }; this.people.push(one); met.add(one); }
    for (const one of this.people) {
      if (met.has(one)) {
        if (!one.visit && one.seen >= STAY) {
          one.visit = { id: (this.serial += 1), name: one.name ?? "", at: one.first, last: now, gone: null };
          this.visits.unshift(one.visit);
          came.push(one.visit);
        }
        if (one.visit) one.visit.last = now;
      } else if (!one.visit) one.last = Math.min(one.last, now - 1);
    }
    this.people = this.people.filter((one) => {
      if (now - one.last < (one.visit ? GONE : 1000)) return true;
      if (one.visit) { one.visit.gone = one.last; left.push(one.visit); }
      return false;
    });
    if (this.visits.length > 200) this.visits.length = 200;
    return { came, left };
  }

  get here() { return this.people.filter((one) => one.visit).length; }

  /** Somebody in sight whose name is still to be read, the least tried first. */
  unread(now) {
    return this.people.filter((one) => !one.name && one.last === now && one.seen >= 2 && one.reads < READS).sort((a, b) => a.reads - b.reads)[0] ?? null;
  }

  /** What was read under somebody. Two readings that agree make the name; when none do, the surest one does. Returns whether the name is known now. */
  heard(one, text, sure = 0) {
    one.reads += 1;
    if (one.name) return false;
    const read = asName(text);
    if (read) {
      const old = one.votes.get(read) ?? { n: 0, sure: 0 };
      one.votes.set(read, { n: old.n + 1, sure: Math.max(old.sure, sure) });
    }
    const [name, best] = [...one.votes].sort((a, b) => b[1].n - a[1].n || b[1].sure - a[1].sure)[0] ?? [];
    if (!name || (best.n < 2 && (one.reads < READS || best.sure < 80))) return false;
    one.name = name;
    const old = this.visits.find((v) => v !== one.visit && v.name === name && v.gone !== null && one.last - v.gone < BACK);
    if (old && one.visit) { // out of sight for a moment: the same visit goes on
      this.visits.splice(this.visits.indexOf(one.visit), 1);
      Object.assign(old, { gone: null, last: one.last });
      one.visit = old;
    } else if (one.visit) one.visit.name = name;
    return true;
  }

  /** The watch stopped: everybody is out of sight. */
  stop() { for (const one of this.people) if (one.visit) one.visit.gone = one.last; this.people = []; }
}
