// What is known about the game's maps: which map a line of text names, which
// monsters live there, and how big their sprites are. No DOM in the logic;
// the network and image loading are passed in, so it runs in tests too.
//
// Data: maplestory.io, an open community API (no key; it allows browser calls).
// Its map and monster lists are from the old global version 83, which is the
// closest public data set to the classic game. A newer or changed map may be missing.

export const API = "https://maplestory.io/api/GMS/83";
export const CREDIT = { name: "maplestory.io", url: "https://maplestory.io" };

const norm = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");

/** How alike two short texts are, 0..1 (1 = same letters). */
export function similarity(a, b) {
  if (a === b) return 1;
  if (!a.length || !b.length) return 0;
  if (Math.abs(a.length - b.length) > Math.max(a.length, b.length) * 0.4) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return 1 - prev[b.length] / Math.max(a.length, b.length);
}

/** Adds the compact forms once, so matching thousands of maps stays fast. */
export function indexMaps(list) {
  return list
    .filter((m) => m.name)
    .map((m) => ({ id: m.id, name: m.name, street: m.streetName ?? "", n: norm(m.name), s: norm(m.streetName ?? "") }))
    .filter((m) => m.n.length >= 3);
}

/**
 * Finds the map that the text lines read from the screen name.
 * Returns { map, score, same } or null. `same` = how many maps share that name.
 * A line must match the map name closely; the street name only breaks ties.
 */
export function matchMap(lines, maps, minScore = 0.82) {
  const texts = lines.map(norm).filter((t) => t.length >= 3);
  if (!texts.length) return null;
  const best = (target) => {
    let top = 0;
    for (const t of texts) {
      // The whole name inside a longer line also counts (a title bar, "Street - Map").
      const score = target.length >= 8 && t.includes(target) ? 0.97 : similarity(t, target);
      if (score > top) top = score;
    }
    return top;
  };
  const nameScore = new Map();
  const streetScore = new Map();
  let winner = null;
  for (const m of maps) {
    if (!nameScore.has(m.n)) nameScore.set(m.n, best(m.n));
    const name = nameScore.get(m.n);
    if (name < minScore) continue;
    if (!streetScore.has(m.s)) streetScore.set(m.s, m.s.length >= 3 ? best(m.s) : 0);
    // Longer names win a tie: "Henesys Hunting Ground I" over "Henesys".
    const total = name + 0.15 * streetScore.get(m.s) + m.n.length / 10000;
    if (!winner || total > winner.total) winner = { map: m, score: name, total };
  }
  if (!winner) return null;
  const same = maps.filter((m) => m.n === winner.map.n).length;
  return { map: winner.map, score: winner.score, same };
}

/** The size that "regular" means on a map: the widest and the tallest regular monster. */
export function reference(mobs) {
  const sized = mobs.filter((m) => m.w && m.h);
  const regular = sized.filter((m) => !m.boss);
  const pool = regular.length ? regular : sized;
  if (!pool.length) return null;
  const tallest = pool.reduce((a, b) => (b.h > a.h ? b : a));
  return { w: Math.max(...pool.map((m) => m.w)), h: tallest.h, name: tallest.name };
}

export class MapData {
  /**
   * fetchJson(url) -> parsed JSON; imageSize(url) -> { w, h } or null;
   * store: { get(key), set(key, value) } for results that are worth keeping.
   */
  constructor({ fetchJson, imageSize, store = null, api = API }) {
    Object.assign(this, { fetchJson, imageSize, store, api });
  }

  /** All maps, ready for matchMap. One request, then kept for the visit. */
  maps() {
    this.mapList ??= this.fetchJson(`${this.api}/map`).then(indexMaps).catch((err) => { this.mapList = null; throw err; });
    return this.mapList;
  }

  /** id -> { level, boss } for every monster. One request, then kept. */
  mobIndex() {
    this.mobList ??= this.fetchJson(`${this.api}/mob`)
      .then((list) => new Map(list.map((m) => [m.id, { level: m.level, boss: Boolean(m.isBoss) }])))
      .catch((err) => { this.mobList = null; throw err; });
    return this.mobList;
  }

  async spriteSize(id) {
    for (const pose of ["stand", "fly", "move"]) {
      const size = await this.imageSize(`${this.api}/mob/${id}/render/${pose}`).catch(() => null);
      if (size?.w) return size;
    }
    return null;
  }

  /** The monsters of one map with their sprite sizes: { id, name, street, mobs, ref }. */
  async load(mapId) {
    const key = `map.${mapId}`;
    const saved = this.store?.get(key);
    if (saved) return saved;
    const [map, index] = await Promise.all([this.fetchJson(`${this.api}/map/${mapId}`), this.mobIndex()]);
    const byId = new Map();
    for (const m of map.mobs ?? []) {
      if (!byId.has(m.id)) byId.set(m.id, { id: m.id, name: m.name ?? `#${m.id}`, count: 0, ...(index.get(m.id) ?? { level: null, boss: false }) });
      byId.get(m.id).count += 1;
    }
    const mobs = [...byId.values()];
    for (const mob of mobs) Object.assign(mob, (await this.spriteSize(mob.id)) ?? { w: 0, h: 0 }); // one at a time: polite to the API
    mobs.sort((a, b) => b.h * b.w - a.h * a.w);
    const info = { id: mapId, name: map.name, street: map.streetName ?? "", mobs, ref: reference(mobs) };
    if (mobs.every((m) => m.w)) this.store?.set(key, info);
    return info;
  }
}
