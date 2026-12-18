// What is known about the game's maps: which map a line of text names, which
// monsters live there, and how big their sprites are. No DOM in the logic;
// the network is passed in, so it runs in tests too.
//
// Data: JSON dumps of the MapleStory Classic World client files, kept in a
// public GitHub repository and updated after each game patch. Every dump is a
// folder named <client version>-<date>; the newest one is used. The files are
// read straight from GitHub (no key; browser calls are allowed).
// The game data itself belongs to NEXON; the repository is unofficial.

export const REPO = "jaydieudigne-cmyk/maplestory-wz-dumps";
export const RAW = `https://raw.githubusercontent.com/${REPO}/HEAD/classic`;
export const VERSIONS = `https://api.github.com/repos/${REPO}/contents/classic`;
export const FALLBACK_VERSION = "1.1.0.0-20261217"; // used when the list of dumps cannot be read
export const CREDIT = { name: "maplestory-wz-dumps", url: `https://github.com/${REPO}` };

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

/**
 * What the detectors are told about a map: the size that "regular" means
 * there, its regular monsters (how much the game is enlarged on screen is
 * worked out from them), and the bosses to count as soon as one shows up.
 * A boss is counted unless its id is in `off` (the user unticked it in the
 * monster list): then it is one more regular monster, and it raises the bar.
 * On a map with no regular monster to compare with, the boss is the bar.
 */
export function worldOf(info, off = new Set()) {
  const mobs = info.mobs.map((m) => ({ ...m, boss: Boolean(m.boss) && !off.has(m.id) }));
  const ref = reference(mobs);
  if (!ref) return null;
  const sized = mobs.filter((m) => m.w && m.h);
  const regular = sized.filter((m) => !m.boss);
  return {
    ref: { w: ref.w, h: ref.h }, refName: ref.name, mapId: info.id,
    mobs: regular.map(({ w, h }) => ({ w, h })),
    bosses: regular.length ? sized.filter((m) => m.boss).map(({ id, name, w, h }) => ({ id, name, w, h })) : [],
  };
}

/** Every picture node ("canvas") under a node of a dumped file. */
function canvases(node, out = []) {
  if (!node || typeof node !== "object") return out;
  if (node._canvas) out.push(node);
  else for (const child of Object.values(node)) canvases(child, out);
  return out;
}

/** The size a monster takes on screen: its largest standing (or flying, or walking) picture. */
export function spriteSize(mob) {
  for (const pose of ["stand", "fly", "move"]) {
    const boxes = canvases(mob?.[pose]).filter((c) => c.lt && c.rb);
    if (!boxes.length) continue;
    return { w: Math.max(...boxes.map((c) => c.rb._x - c.lt._x)), h: Math.max(...boxes.map((c) => c.rb._y - c.lt._y)) };
  }
  return null;
}

export class MapData {
  /**
   * fetchJson(url) -> parsed JSON;
   * store: { get(key), set(key, value) } for results that are worth keeping.
   */
  constructor({ fetchJson, store = null, raw = RAW, versions = VERSIONS }) {
    Object.assign(this, { fetchJson, store, raw, versions });
  }

  /** The newest dump folder, e.g. "1.1.0.0-20261217". Asked once per visit. */
  version() {
    this.newest ??= this.fetchJson(this.versions)
      .then((list) => list.filter((e) => e.type === "dir").map((e) => e.name).sort((a, b) => a.slice(-8).localeCompare(b.slice(-8))).pop() ?? FALLBACK_VERSION)
      .catch(() => FALLBACK_VERSION);
    return this.newest;
  }

  async file(path) {
    return this.fetchJson(`${this.raw}/${await this.version()}/${path}`);
  }

  /** All maps, ready for matchMap. One request, then kept for the visit. */
  maps() {
    this.mapList ??= this.file("String/Map.img.json")
      .then((areas) => indexMaps(Object.values(areas).flatMap((area) =>
        Object.entries(area ?? {}).map(([id, m]) => ({ id, name: m.mapName, streetName: m.streetName })))))
      .catch((err) => { this.mapList = null; throw err; });
    return this.mapList;
  }

  /** Monster names by id without leading zeros. One request, then kept. */
  mobNames() {
    this.names ??= this.file("String/Mob.img.json").catch((err) => { this.names = null; throw err; });
    return this.names;
  }

  /** One monster: { level, boss, w, h }. Some monsters borrow another one's pictures ("link"). */
  async mob(id) {
    const own = await this.file(`Mob/${id}.img.json`);
    const info = own.info ?? {};
    let size = spriteSize(own);
    if (!size && info.link) size = spriteSize(await this.file(`Mob/${String(info.link).padStart(7, "0")}.img.json`).catch(() => null));
    return { level: Number(info.level) || null, boss: Boolean(Number(info.boss)), ...(size ?? { w: 0, h: 0 }) };
  }

  /** The monsters of one map with their sprite sizes: { id, name, street, version, mobs, ref }. */
  async load(mapId) {
    const version = await this.version();
    const key = `map.${version}.${mapId}`;
    const saved = this.store?.get(key);
    if (saved) return saved;
    // A few maps have a name in the game's text but no map file (13 of 410 in
    // the 2026-12-17 dump). They load as a map with no monsters, not as an error.
    const mapFile = this.file(`Map/Map/Map${mapId[0]}/${mapId}.img.json`).catch((err) => {
      if (/^404\b/.test(err.message)) return {};
      throw err;
    });
    const [map, names, maps] = await Promise.all([mapFile, this.mobNames(), this.maps()]);
    const byId = new Map();
    for (const life of Object.values(map.life ?? {})) {
      if (life?.type !== "m") continue;
      const id = String(life.id).padStart(7, "0");
      if (!byId.has(id)) byId.set(id, { id, name: names[String(Number(id))]?.name ?? `#${id}`, count: 0 });
      byId.get(id).count += 1;
    }
    const mobs = [...byId.values()];
    for (const mob of mobs) Object.assign(mob, await this.mob(mob.id).catch(() => ({ level: null, boss: false, w: 0, h: 0 })));
    mobs.sort((a, b) => b.h * b.w - a.h * a.w);
    const entry = maps.find((m) => m.id === mapId);
    const info = { id: mapId, name: entry?.name ?? mapId, street: entry?.street ?? "", version, mobs, ref: reference(mobs) };
    if (mobs.every((m) => m.w)) this.store?.set(key, info);
    return info;
  }
}
