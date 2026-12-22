// Makes the atlas: one small file (data/atlas.json) with what the page needs
// from a dump of the game's client files: every map with its town mark and its
// monsters, and every monster with its level, boss flag and sprite size.
// The page reads the atlas instead of hundreds of dump files, and the list of
// what changed since the previous dump is what the page shows as "what's new".
// No network and no file access in buildAtlas: it runs in tests.
import { readFile, readdir } from "node:fs/promises";
import { join } from "node:path";
import { spriteSize } from "../src/mapinfo.js";

export const FORMAT = 1;
const MOB_ID = /^\d{7}$/;
const MAP_ID = /^\d{9}$/;
const MARK = /^[A-Za-z0-9]{1,30}$/;

// Everything that comes out of a dump is someone else's text: it is cut to
// size and stripped of control characters before it goes into the atlas.
const clean = (text, max = 80) => String(text ?? "").replace(/[\u0000-\u001f\u007f]/g, " ").replace(/\s+/g, " ").trim().slice(0, max);
const whole = (n, max) => (Number.isFinite(Number(n)) && Number(n) > 0 && Number(n) <= max ? Math.round(Number(n)) : 0);

/** Reads the parts of a dump folder that the atlas is made of. */
export async function readDump(dir) {
  const json = async (path) => JSON.parse(await readFile(join(dir, path), "utf8"));
  const images = async (path) => (await readdir(join(dir, path))).filter((f) => f.endsWith(".img.json")).sort();
  const dump = { mapNames: await json("String/Map.img.json"), mobNames: await json("String/Mob.img.json"), mobs: {}, maps: {} };
  for (const file of await images("Mob")) dump.mobs[file.slice(0, -9)] = await json(`Mob/${file}`);
  for (const folder of (await readdir(join(dir, "Map/Map"))).filter((f) => /^Map\d$/.test(f)).sort()) {
    for (const file of await images(`Map/Map/${folder}`)) dump.maps[file.slice(0, -9)] = await json(`Map/Map/${folder}/${file}`);
  }
  return dump;
}

const linkOf = (mob) => (mob?.info?.link ? String(mob.info.link).padStart(7, "0") : null);

/**
 * The atlas of one dump.
 * version: the dump's folder name; previous: an older atlas, for the list of
 * changes; art: { monster id: picture id } from matchArt.
 */
export function buildAtlas(dump, { version, built = new Date().toISOString(), source = "", previous = null, art = {} } = {}) {
  const mobs = {};
  for (const id of Object.keys(dump.mobs).filter((id) => MOB_ID.test(id)).sort()) {
    const info = dump.mobs[id].info ?? {};
    // Some monsters borrow another one's pictures ("link").
    const size = spriteSize(dump.mobs[id]) ?? spriteSize(dump.mobs[linkOf(dump.mobs[id])]);
    const mob = { name: clean(dump.mobNames[String(Number(id))]?.name) || `#${id}` };
    if (whole(info.level, 999)) mob.level = whole(info.level, 999);
    if (Number(info.boss)) mob.boss = true;
    if (mob.boss && whole(info.maxHP, 1e12)) mob.hp = whole(info.maxHP, 1e12); // a fight is measured against it
    if (size && whole(size.w, 5000) && whole(size.h, 5000)) Object.assign(mob, { w: whole(size.w, 5000), h: whole(size.h, 5000) });
    if (Number.isInteger(art[id]) && art[id] > 0) mob.art = art[id];
    mobs[id] = mob;
  }

  const maps = [];
  const seen = new Set();
  for (const area of Object.values(dump.mapNames ?? {})) {
    for (const [id, text] of Object.entries(area ?? {})) {
      const name = clean(text?.mapName);
      if (!MAP_ID.test(id) || !name || seen.has(id)) continue;
      seen.add(id);
      const map = { id, name, street: clean(text.streetName) };
      const file = dump.maps[id];
      if (file) {
        const mark = String(file.info?.mapMark ?? "");
        if (MARK.test(mark) && mark !== "None") map.mark = mark;
        const counts = {};
        for (const life of Object.values(file.life ?? {})) {
          if (life?.type !== "m") continue;
          const mobId = String(life.id).padStart(7, "0");
          if (MOB_ID.test(mobId)) counts[mobId] = (counts[mobId] ?? 0) + 1;
        }
        const ids = Object.keys(counts).sort();
        if (ids.length) map.mobs = Object.fromEntries(ids.map((mobId) => [mobId, counts[mobId]]));
      }
      maps.push(map);
    }
  }
  maps.sort((a, b) => a.id.localeCompare(b.id));

  const atlas = { format: FORMAT, version, built, source, changes: null, history: [], mobs, maps };
  if (previous?.format === FORMAT && previous.version !== version) {
    atlas.changes = diff(previous, atlas);
    const c = atlas.changes;
    atlas.history = [
      { version, built, newMaps: c.newMaps.length, removedMaps: c.removedMaps.length, changedSpawns: c.changedSpawns.length, newMobs: c.newMobs.length },
      ...(previous.history ?? []),
    ].slice(0, 20);
  } else if (previous?.format === FORMAT) {
    // The same dump built again (new pictures, say): what changed in the game stays as it was.
    Object.assign(atlas, { changes: previous.changes ?? null, history: previous.history ?? [] });
  }
  return atlas;
}

/** What is different in `next` compared with `previous`: the news of a game update. */
export function diff(previous, next) {
  const before = new Map(previous.maps.map((m) => [m.id, m]));
  const after = new Map(next.maps.map((m) => [m.id, m]));
  const brief = (m) => ({ id: m.id, name: m.name, street: m.street, ...(m.mark ? { mark: m.mark } : {}) });
  const spawns = (m) => JSON.stringify(m.mobs ?? {});
  return {
    from: previous.version,
    newMaps: next.maps.filter((m) => !before.has(m.id)).map(brief),
    removedMaps: previous.maps.filter((m) => !after.has(m.id)).map(brief),
    renamedMaps: next.maps.filter((m) => before.has(m.id) && before.get(m.id).name !== m.name).map((m) => ({ ...brief(m), was: before.get(m.id).name })),
    changedSpawns: next.maps.filter((m) => before.has(m.id) && spawns(before.get(m.id)) !== spawns(m)).map(brief),
    newMobs: Object.keys(next.mobs).filter((id) => !previous.mobs[id]).map((id) => ({ id, name: next.mobs[id].name })),
  };
}

/**
 * Which picture goes with which monster. The dump has no pictures, so each
 * monster is matched by name to a public list of monsters that do have one
 * (`list`: [{ id, name, level, isBoss }]). Several entries can share a name
 * (two sizes of one boss, event copies): the one whose picture is closest in
 * size to the dump's box wins, and a picture of a wildly different size is
 * not used at all. The sizes are never equal: the dump gives the body box, a
 * picture also has the weapon, the wings and the like.
 * `size(id)` -> { w, h } of a picture, or null. `known` are matches from an
 * earlier build ({ id: { name, art } }): they are not asked again.
 */
export async function matchArt(dump, mobs, { list = [], size = async () => null, known = {} } = {}) {
  const norm = (text) => String(text ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
  const byName = new Map();
  for (const entry of list) {
    const key = norm(entry.name);
    if (!key || !Number.isInteger(entry.id)) continue;
    if (!byName.has(key)) byName.set(key, []);
    byName.get(key).push(entry);
  }
  const art = {};
  for (const [id, mob] of Object.entries(mobs)) {
    if (known[id]?.name === mob.name && Number.isInteger(known[id].art)) { art[id] = known[id].art; continue; }
    if (!mob.w || linkOf(dump.mobs[id])) continue; // borrowed pictures are settled below
    const options = byName.get(norm(mob.name)) ?? byName.get(norm(mob.name.replace(/\s*\d+$/, ""))) ?? [];
    const order = [...options].sort((a, b) =>
      (Boolean(b.isBoss) === Boolean(mob.boss)) - (Boolean(a.isBoss) === Boolean(mob.boss))
      || Math.abs((a.level ?? 0) - (mob.level ?? 0)) - Math.abs((b.level ?? 0) - (mob.level ?? 0))
      || a.id - b.id);
    let best = null;
    for (const option of order.slice(0, 5)) {
      const s = await size(option.id).catch(() => null);
      if (!s?.w || !s.h) continue;
      const [rw, rh] = [s.w / mob.w, s.h / mob.h];
      if (Math.min(rw, rh) < 0.4 || Math.max(rw, rh) > 3) continue; // another monster with the same name
      const off = Math.abs(Math.log(rw)) + Math.abs(Math.log(rh));
      if (!best || off < best.off - 1e-9) best = { id: option.id, off };
      if (off < 0.25) break; // close enough: the copies that follow have the same picture
    }
    if (best) art[id] = best.id;
  }
  for (const id of Object.keys(mobs)) {
    const from = linkOf(dump.mobs[id]);
    if (!art[id] && from && art[from]) art[id] = art[from]; // the same pictures, so the same picture
  }
  return art;
}

/** The atlas as text: one monster and one map a line, so an update reads well as a diff. */
export function stringify(atlas) {
  const { mobs, maps, ...head } = atlas;
  const rows = (items) => items.map((item, i) => `    ${item}${i < items.length - 1 ? "," : ""}`).join("\n");
  const top = JSON.stringify(head, null, 2).slice(0, -2); // without the closing brace
  return `${top},\n  "mobs": {\n${rows(Object.entries(mobs).map(([id, mob]) => `${JSON.stringify(id)}: ${JSON.stringify(mob)}`))}\n  },\n  "maps": [\n${rows(maps.map((m) => JSON.stringify(m)))}\n  ]\n}\n`;
}

/** Checks that a parsed atlas has the shape the page expects. Throws with the reason. */
export function check(atlas) {
  const fail = (why) => { throw new Error(`atlas: ${why}`); };
  if (atlas?.format !== FORMAT) fail("unknown format");
  if (!/^[\w.-]{3,40}$/.test(atlas.version ?? "")) fail("bad version");
  if (!Array.isArray(atlas.maps) || atlas.maps.length < 1) fail("no maps");
  for (const m of atlas.maps) {
    if (!MAP_ID.test(m.id) || !m.name) fail(`bad map ${JSON.stringify(m).slice(0, 80)}`);
    for (const [id, count] of Object.entries(m.mobs ?? {})) if (!atlas.mobs[id] || !(count > 0)) fail(`map ${m.id} names an unknown monster ${id}`);
  }
  return atlas;
}
