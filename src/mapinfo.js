// What is known about the game's maps: which map a line of text names, which
// monsters live there, and how big their sprites are. No DOM in the logic;
// the network is passed in, so it runs in tests too.
//
// Data: JSON dumps of the MapleStory Classic World client files, kept in a
// public GitHub repository and updated after each game patch. Every dump is a
// folder named <client version>-<date>; the newest one is used.
// This site keeps its own small snapshot of the newest dump (data/atlas.json:
// every map with its town mark and monsters, every monster with its size),
// rebuilt by tools/update-data.mjs after each game update. The snapshot is
// used when it is as new as the newest dump; otherwise the dump's own files
// are read straight from GitHub (no key; browser calls are allowed), so a game
// update shows up at once, before the snapshot catches up.
// The game data itself belongs to NEXON; the repository is unofficial.

export const REPO = "jaydieudigne-cmyk/maplestory-wz-dumps";
export const RAW = `https://raw.githubusercontent.com/${REPO}/HEAD/classic`;
export const VERSIONS = `https://api.github.com/repos/${REPO}/contents/classic`;
export const FALLBACK_VERSION = "1.1.0.0-20261217"; // used when the list of dumps cannot be read
export const CREDIT = { name: "maplestory-wz-dumps", url: `https://github.com/${REPO}` };

const norm = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, "");
const words = (text) => text.toLowerCase().split(/\s+/).map((w) => w.replace(/[^a-z0-9]/g, "")).filter(Boolean);

/**
 * A Roman number at the end of a line as the reader sees it: "III" often
 * comes out as "Ill", "lll", "Il|" or "IIl" (2026-12-21, Thicket Around the
 * Beach III was taken for "I"). A last word of only such strokes becomes as
 * many I's. Plain digits ("1", "11") stay: some names end in a number.
 */
export function readNumeral(line) {
  return line.replace(/(\s)([Il1|!i]{1,4})[\s.,:;'"`]*$/, (all, space, strokes) => (/^\d+$/.test(strokes) ? all : space + "I".repeat(strokes.length)));
}
const NUMERAL = /\s(I{1,3}|IV|V|VI{1,3}|IX|X)$/; // the number at the end of a map's name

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
    .map((m) => ({ id: m.id, name: m.name, street: m.streetName ?? "", n: norm(m.name), w: words(m.name).join(" "), base: norm(m.name.replace(NUMERAL, "")), s: norm(m.streetName ?? ""), sw: words(m.streetName ?? "").join(" "), ...(m.mark ? { mark: m.mark } : {}) }))
    .filter((m) => m.n.length >= 3);
}

/**
 * Finds the map that the text lines read from the screen name.
 * Returns { map, score, same } or null. `same` = how many maps share that name.
 * A line must match the map name closely; the street name only breaks ties.
 */
/**
 * More ways to read one line of the map's label: the street and the map on their own (the game writes
 * "Street : Map" on one line when the minimap is folded up), and without the junk that the window's own
 * buttons leave at its end ("... Beach Ill OB EE 3)": the -, + and WORLD buttons, 2026-12-21). Only
 * words that no map name has are dropped: all capitals but a Roman number, one letter, no letters.
 */
export function readings(line) {
  const out = new Set([line]);
  for (const part of [line, ...line.split(/\s*[:：]\s+|\s+[:：]\s*/)]) {
    out.add(part.trim());
    const tokens = part.trim().split(/\s+/);
    while (tokens.length > 1 && /^(?:[^A-Za-z]*|(?![IVX]+$)[A-Z]{2,}[^a-z]*|[A-Za-z][^A-Za-z]*)$/.test(tokens.at(-1))) tokens.pop();
    out.add(tokens.join(" "));
  }
  return [...out].filter(Boolean);
}

export function matchMap(lines, maps, minScore = 0.82) {
  const read = lines.flatMap(readings).map(readNumeral);
  const texts = read.map(norm).filter((t) => t.length >= 3);
  if (!texts.length) return null;
  const spaced = read.map((line) => ` ${words(line).join(" ")} `);
  const best = (target, spacedTarget = null) => {
    let top = 0;
    for (const t of texts) {
      const score = similarity(t, target);
      if (score > top) top = score;
    }
    // The whole name inside a longer line also counts (a title bar, "Street - Map"), but only as whole
    // words: "Thicket Around the Beach I" is inside "...Beach Ill" letter by letter, not word by word.
    if (top < 0.97 && spacedTarget && target.length >= 8 && spaced.some((line) => line.includes(` ${spacedTarget} `))) top = 0.97;
    return top;
  };
  const nameScore = new Map();
  const streetScore = new Map();
  let winner = null;
  for (const m of maps) {
    if (!nameScore.has(m.n)) nameScore.set(m.n, best(m.n, m.w));
    const name = nameScore.get(m.n);
    if (name < minScore) continue;
    if (!streetScore.has(m.s)) streetScore.set(m.s, m.s.length >= 3 ? best(m.s, m.sw) : 0);
    // Longer names win a tie: "Henesys Hunting Ground I" over "Henesys".
    const total = name + 0.15 * streetScore.get(m.s) + m.n.length / 10000;
    if (!winner || total > winner.total) winner = { map: m, score: name, total };
  }
  if (!winner) return null;
  // "Beach I", "Beach II" and "Beach III" differ only in their number: when none was read, any of them is a guess.
  if (winner.map.base !== winner.map.n && maps.some((m) => m.base === winner.map.base && m.n !== winner.map.n)) {
    const numeral = winner.map.name.match(NUMERAL)[1];
    if (!read.some((line) => words(line).includes(numeral.toLowerCase()))) return null;
  }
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
 * worked out from them, and they are told apart by their pictures), and the
 * bosses to alert on. A boss is alerted on unless its id is in `off` (the
 * user unticked it on the map card): then it is one more regular monster,
 * named in `muted`. On a map with no regular monster to compare with, the
 * boss is the size that "regular" means; its picture still tells it apart.
 */
export function worldOf(info, off = new Set()) {
  const mobs = info.mobs.map((m) => ({ ...m, boss: Boolean(m.boss) && !off.has(m.id) }));
  const ref = reference(mobs);
  if (!ref) return null;
  const sized = mobs.filter((m) => m.w && m.h);
  const regular = sized.filter((m) => !m.boss);
  return {
    ref: { w: ref.w, h: ref.h }, refName: ref.name, mapId: info.id,
    mobs: regular.map(({ id, name, w, h }) => ({ id, name, w, h })),
    bosses: sized.filter((m) => m.boss).map(({ id, name, w, h }) => ({ id, name, w, h })),
    muted: info.mobs.filter((m) => m.boss && off.has(m.id)).map((m) => m.name),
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
   * store: { get(key), set(key, value) } for results that are worth keeping;
   * atlas: the address of the site's own snapshot (data/atlas.json), or null
   * to read everything from the dump.
   */
  constructor({ fetchJson, store = null, raw = RAW, versions = VERSIONS, atlas = null }) {
    Object.assign(this, { fetchJson, store, raw, versions, atlas });
  }

  /** The snapshot, or null when there is none or it cannot be read. Asked once per visit. */
  snapshot() {
    this.snap ??= !this.atlas ? Promise.resolve(null)
      : this.fetchJson(this.atlas).then((a) => (a?.format === 1 && Array.isArray(a.maps) && a.mobs ? a : null)).catch(() => null);
    return this.snap;
  }

  /** The snapshot when it was built from the newest dump; null when the dump is newer (or there is no snapshot). */
  async fresh() {
    const snap = await this.snapshot();
    return snap && snap.version === (await this.version()) ? snap : null;
  }

  /** Adds what only the snapshot knows (the town mark, which picture is whose) to a map read from the dump. */
  async dress(info) {
    const snap = await this.snapshot();
    if (!snap) return info;
    const art = new Map(Object.values(snap.mobs).filter((m) => m.art).map((m) => [m.name, m.art]));
    return {
      ...info,
      mark: info.mark ?? snap.maps.find((m) => m.id === info.id)?.mark ?? null,
      mobs: info.mobs.map((m) => ({ ...m, ...(!m.art && art.has(m.name) ? { art: art.get(m.name) } : {}), ...(!m.hp && snap.mobs[m.id]?.hp ? { hp: snap.mobs[m.id].hp } : {}) })),
    };
  }

  /** The newest dump folder, e.g. "1.1.0.0-20261217". Asked once per visit. */
  version() {
    this.newest ??= this.fetchJson(this.versions)
      .then((list) => list.filter((e) => e.type === "dir").map((e) => e.name).sort((a, b) => a.slice(-8).localeCompare(b.slice(-8))).pop() ?? FALLBACK_VERSION)
      .catch(async () => (await this.snapshot())?.version ?? FALLBACK_VERSION); // the list cannot be read: what the snapshot was built from
    return this.newest;
  }

  async file(path) {
    return this.fetchJson(`${this.raw}/${await this.version()}/${path}`);
  }

  /** All maps, ready for matchMap. One request, then kept for the visit. */
  maps() {
    this.mapList ??= this.fresh()
      .then((snap) => (snap
        ? indexMaps(snap.maps.map((m) => ({ id: m.id, name: m.name, streetName: m.street, mark: m.mark })))
        : this.file("String/Map.img.json").then((areas) => indexMaps(Object.values(areas).flatMap((area) =>
          Object.entries(area ?? {}).map(([id, m]) => ({ id, name: m.mapName, streetName: m.streetName })))))))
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
    return { level: Number(info.level) || null, boss: Boolean(Number(info.boss)), ...(Number(info.boss) && Number(info.maxHP) > 0 ? { hp: Number(info.maxHP) } : {}), ...(size ?? { w: 0, h: 0 }) };
  }

  /** A map out of the snapshot, in the same shape as one read from the dump; null if the snapshot does not have it. */
  static fromSnapshot(snap, mapId) {
    const entry = snap.maps.find((m) => m.id === mapId);
    if (!entry) return null;
    const mobs = Object.entries(entry.mobs ?? {}).map(([id, count]) => {
      const m = snap.mobs[id] ?? {};
      return { id, name: m.name ?? `#${id}`, count, level: m.level ?? null, boss: Boolean(m.boss), w: m.w ?? 0, h: m.h ?? 0, ...(m.hp ? { hp: m.hp } : {}), ...(m.art ? { art: m.art } : {}) };
    });
    mobs.sort((a, b) => b.h * b.w - a.h * a.w);
    return { id: mapId, name: entry.name, street: entry.street ?? "", mark: entry.mark ?? null, version: snap.version, mobs, ref: reference(mobs) };
  }

  /**
   * The monsters of one map with their sprite sizes:
   * { id, name, street, mark, version, mobs, ref }. A monster may carry `art`,
   * the number of its picture.
   */
  async load(mapId) {
    const snap = await this.fresh();
    const quick = snap && MapData.fromSnapshot(snap, mapId);
    if (quick) return quick; // no requests at all
    const version = await this.version();
    const key = `map.${version}.${mapId}`;
    const saved = this.store?.get(key);
    if (saved) return this.dress(saved);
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
    const mark = String(map.info?.mapMark ?? "");
    const info = { id: mapId, name: entry?.name ?? mapId, street: entry?.street ?? "", version, mobs, ref: reference(mobs), ...(/^[A-Za-z0-9]{1,30}$/.test(mark) && mark !== "None" ? { mark } : {}) };
    if (mobs.every((m) => m.w)) this.store?.set(key, info);
    return this.dress(info);
  }
}
