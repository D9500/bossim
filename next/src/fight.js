// A boss fight and what is remembered of it: how long the boss has been there,
// how much of its HP is left, how much of the damage is the player's own, and
// the boss log, with how long the watch ran until each boss came. Plain
// arithmetic, no DOM: it runs in tests.

/** Milliseconds as a running clock: "03:12", "1:03:12". */
export function clock(ms) {
  const s = Math.max(0, Math.floor(ms / 1000)), two = (n) => String(n).padStart(2, "0");
  return (s >= 3600 ? `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}` : two(Math.floor(s / 60))) + `:${two(s % 60)}`;
}

export const UNSEEN = 8000; // not seen for this many milliseconds: the clock waits at the last sighting
const BEATEN = 0.05; // with no more than this left on its HP bar when it was seen last, it did not walk away: it was beaten
export const GONE = 45000; // not seen for this many milliseconds: it was beaten, or it left. A crowd can hide it for a while
const OWN_BEFORE = 450, OWN_AFTER = 1100; // a number is the player's own when it came up this long before or after their MP went down

export class Fight {
  /** boss: { id, name, hp }, hp 0 when it is not known. at: when it was first seen; watch: how long the watch had run by then. */
  constructor({ boss, at, watch = 0, map = "", channel = "", gone = GONE }) {
    Object.assign(this, { boss, at, watch, map, channel, gone, last: at, over: false });
    this.read = 0; // all the damage that was read off the screen
    this.own = 0; // the part of it that is the player's
    this.casts = 0; // how many times their MP went down
    this.hits = []; // { value, born, own } of the last seconds
    this.spent = []; // when their MP went down, not yet matched with a hit
    this.anchor = null; // the last HP bar that was seen: { share, read, at }
    this.first = null; // …and the first one
    this.factor = 1; // the real damage for each point that was read: in a crowd many numbers are hidden
    this.doubt = null; // { share, times }: a bar that does not go with the one before it, or the very first one
  }

  /** The boss is on screen now. */
  seen(now) { this.last = now; }

  /** What was read off one picture: hits (the new numbers), gauge ({ share } or null), spent (whether the player's MP went down). */
  add(now, { hits = [], gauge = null, spent = false } = {}) {
    if (this.over) return;
    for (const h of hits) { this.read += h.value; this.hits.push({ value: h.value, born: now, own: false }); }
    this.hits = this.hits.filter((h) => now - h.born < 4000);
    if (spent) { this.spent.push(now); this.casts += 1; }
    this.claim(now);
    if (gauge) this.measure(now, gauge.share);
  }

  /** Numbers that came up right after the player used a skill are theirs: one picture's worth of them for each use. */
  claim(now) {
    this.spent = this.spent.filter((time) => {
      const near = this.hits.filter((h) => !h.own && h.born >= time - OWN_BEFORE && h.born <= time + OWN_AFTER);
      if (near.length) {
        const born = near.reduce((a, h) => (Math.abs(h.born - time - 250) < Math.abs(a - time - 250) ? h.born : a), near[0].born);
        for (const h of near) if (h.born === born) { h.own = true; this.own += h.value; }
        return false;
      }
      return now - time <= OWN_AFTER;
    });
  }

  /** The game's own HP bar says how much is left. Between two looks at it, it also says how much of the damage goes unread. */
  measure(now, share) {
    const a = this.anchor;
    // The first bar is believed when it is seen again. HP does not jump up either: that is another
    // monster's bar, unless it stays; then the one before was another monster's.
    if (!a || share > a.share + 0.06) {
      this.doubt = this.doubt && Math.abs(this.doubt.share - share) < 0.1 && now - this.doubt.at < 3000 ? { share, at: now, times: this.doubt.times + 1 } : { share, at: now, times: 1 };
      if (this.doubt.times < (a ? 6 : 2)) return;
      this.first = this.anchor = null;
      this.factor = 1;
    }
    this.doubt = null;
    this.first ??= { share, read: this.read, at: now };
    const drop = (this.first.share - share) * (this.boss.hp || 0), read = this.read - this.first.read;
    if (this.first.share - share >= 0.08 && read > 0) this.factor = Math.min(8, Math.max(1, drop / read));
    this.anchor = { share, read: this.read, at: now };
  }

  /** The share of its HP that is left, 0 to 1; null while nothing is known of it. */
  get left() {
    const { hp } = this.boss, a = this.anchor;
    if (a) return Math.max(0, hp ? a.share - ((this.read - a.read) * this.factor) / hp : a.share);
    return hp && this.read ? Math.max(0.01, 1 - this.read / hp) : null; // by the numbers alone: at most this much
  }

  /** What `left` goes by: "bar" (the game's own HP bar), "numbers", or null. */
  get by() { return this.anchor ? "bar" : this.left === null ? null : "numbers"; }

  /** Whether its HP bar was next to empty when it was seen last. */
  get beaten() { return this.by === "bar" && this.left <= BEATEN; }

  /** The damage done so far, in HP; null when it is not known. */
  get done() { const { left } = this, { hp } = this.boss; return left === null || !hp ? null : Math.round((1 - left) * hp); }

  /** The player's own part of the damage that was read, 0 to 1; null before a skill of theirs was seen to hit. */
  get mine() { return this.own && this.read ? this.own / this.read : null; }

  /** Whether it is on screen, or was a moment ago. */
  here(now) { return !this.over && now - this.last < UNSEEN; }

  /** How long it has been there; while it is not seen, until it was seen last. */
  age(now) { return (this.here(now) ? now : this.last) - this.at; }

  /** True once, when the boss is gone for good. */
  ended(now) {
    if (this.over || now - this.last < this.gone) return false;
    return (this.over = true);
  }

  /** One row for the boss log. */
  entry() {
    const round = (v) => (v === null ? null : Math.round(v * 1000) / 1000);
    return { kind: "boss", at: this.at, boss: this.boss.name, map: this.map, channel: this.channel, watch: this.watch, stay: this.last - this.at, hp: this.boss.hp || null, left: round(this.left), by: this.by, mine: round(this.mine) };
  }
}

/**
 * One visit of a boss is one alert. A boss nobody kills walks about for
 * minutes, off the screen and back again: that is the same boss. It is new
 * again when it was not seen for a while, and on another map or channel or in
 * another share (see forget).
 */
export class Visits {
  constructor() { this.last = new Map(); } // boss id -> when it was seen last, from the alert on

  /** There was an alert about these bosses. */
  alerted(ids, now) { for (const id of ids) this.last.set(id, now); }

  /** These bosses are on screen now; `away`: after this many milliseconds out of sight one is new. */
  seen(ids, now, away) {
    for (const id of ids) {
      if (!this.last.has(id)) continue;
      if (now - this.last.get(id) < away) this.last.set(id, now); else this.last.delete(id);
    }
  }

  /** Whether all of them were alerted about already, in this very visit. */
  known(ids, now, away) { return ids.length > 0 && ids.every((id) => now - (this.last.get(id) ?? -Infinity) < away); }

  forget() { this.last.clear(); }
}

/**
 * The boss log: one row for every boss that came, and one for every watch
 * that ended without one. `store`: { get, set }. The newest row is the first.
 */
export class BossLog {
  constructor(store = null, most = 500) {
    Object.assign(this, { store, most });
    const kept = store?.get("bossLog");
    this.rows = Array.isArray(kept) ? kept.filter((r) => r && Number.isFinite(r.at)) : [];
  }

  add(row) {
    const at = this.rows.findIndex((r) => r.kind === row.kind && r.at === row.at); // the same one, with more known about it
    if (at >= 0) this.rows[at] = row; else { this.rows.push(row); this.rows.sort((a, b) => b.at - a.at); }
    this.rows.length = Math.min(this.rows.length, this.most);
    this.store?.set("bossLog", this.rows);
    return row;
  }

  clear() { this.rows = []; this.store?.set("bossLog", []); }

  /** The boss that was on this map and channel before `time`, or null. */
  before(time, map, channel) {
    return this.rows.find((r) => r.kind === "boss" && r.at < time && r.map === map && r.channel === channel) ?? null;
  }

  /** The log as a table for a spreadsheet. `heads`: the titles of the columns. */
  csv(heads) {
    const two = (n) => String(n).padStart(2, "0");
    const stamp = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`; };
    const cell = (v) => { const s = String(v ?? ""); const safe = /^[=+\-@\t]/.test(s) ? `'${s}` : s; return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe; }; // a text that begins like a formula stays a text
    const long = (ms) => { const s = Math.floor((ms ?? 0) / 1000); return `${Math.floor(s / 3600)}:${two(Math.floor(s / 60) % 60)}:${two(s % 60)}`; };
    const pct = (v) => (v === null || v === undefined ? "" : `${Math.round(v * 100)}%`);
    const rows = this.rows.map((r) => [stamp(r.at), r.map, r.channel, r.boss ?? "", long(r.watch), r.kind === "boss" ? long(r.stay) : "", r.hp, pct(r.left), pct(r.mine)]);
    return `\ufeff${[heads, ...rows].map((row) => row.map(cell).join(",")).join("\r\n")}\r\n`; // the mark in front tells a spreadsheet that the letters are UTF-8
  }
}

/** How long the watch has been running, on this map and channel. */
export class Watch {
  constructor() { this.began = null; this.map = this.channel = ""; this.had = false; }
  start(now, map, channel) { Object.assign(this, { began: now, map, channel, had: false }); }
  run(now) { return this.began === null ? 0 : now - this.began; }
  /** The row of a watch that ended without a boss; null when one came, or when it was too short to tell anything. */
  stop(now) {
    const row = this.began !== null && !this.had && now - this.began >= 60000 ? { kind: "watch", at: this.began, map: this.map, channel: this.channel, watch: now - this.began } : null;
    this.began = null;
    return row;
  }
}
