// Run: node next/test/atlas.test.mjs
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildAtlas, check, diff, matchArt, stringify } from "../tools/atlas.mjs";

let passed = 0;
async function test(name, fn) { await fn(); passed += 1; console.log("ok  ", name); }

const box = (w, h) => ({ _canvas: true, lt: { _x: -w / 2, _y: -h }, rb: { _x: w / 2, _y: 0 } });
const life = (...ids) => Object.fromEntries(ids.map((id, i) => [i, { type: "m", id }]).concat([[99, { type: "n", id: "0000010" }]]));
const dump = () => ({
  mapNames: {
    Victoria: {
      "010000007": { streetName: "Victoria Road", mapName: "Pig Beach" },
      "010000008": { streetName: "Dungeon", mapName: "The Grave of Mushmom" },
      "010000009": { streetName: "Hidden Street", mapName: "A name with no map file" },
      "123": { streetName: "x", mapName: "not a map id" },
    },
    Ossyria: {},
  },
  mobNames: { 10: { name: "Snail" }, 20: { name: "Pig\u0000 " }, 30: { name: "Zombie Mushmom" }, 40: { name: "Ribbon Pig" }, 50: { name: "King Clang" } },
  mobs: {
    "0000010": { info: { level: 1 }, stand: { 0: box(37, 26) } },
    "0000020": { info: { level: "7" }, stand: { 0: box(69, 40) }, move: { 0: box(90, 90) } },
    "0000030": { info: { level: 55, boss: 1 }, stand: { 0: box(119, 99) } },
    "0000040": { info: { level: 10, link: "0000020" } },
    "0000050": { info: { level: 50, boss: 1 }, stand: { 0: box(142, 129) } },
    "junk": { info: {} },
  },
  maps: {
    "010000007": { info: { mapMark: "Rith" }, life: life("0000020", "0000020", "0000010", "0000040") },
    "010000008": { info: { mapMark: "Dungeon" }, life: life("0000030", "0000010") },
    "010000010": { info: { mapMark: "None" }, life: {} },
  },
});

await test("the atlas holds every named map with its mark and monsters, and every monster with its size", () => {
  const atlas = buildAtlas(dump(), { version: "1.1.0.0-20261209", built: "t", art: { "0000010": 100100, "0000030": 6300005, "0000020": 0 } });
  assert.deepEqual(atlas.maps, [
    { id: "010000007", name: "Pig Beach", street: "Victoria Road", mark: "Rith", mobs: { "0000010": 1, "0000020": 2, "0000040": 1 } },
    { id: "010000008", name: "The Grave of Mushmom", street: "Dungeon", mark: "Dungeon", mobs: { "0000010": 1, "0000030": 1 } },
    { id: "010000009", name: "A name with no map file", street: "Hidden Street" },
  ]);
  assert.deepEqual(atlas.mobs["0000010"], { name: "Snail", level: 1, w: 37, h: 26, art: 100100 });
  assert.deepEqual(atlas.mobs["0000020"], { name: "Pig", level: 7, w: 69, h: 40 }, "the standing picture sets the size; odd characters are dropped from names");
  assert.deepEqual(atlas.mobs["0000030"], { name: "Zombie Mushmom", level: 55, boss: true, w: 119, h: 99, art: 6300005 });
  assert.deepEqual(atlas.mobs["0000040"], { name: "Ribbon Pig", level: 10, w: 69, h: 40 }, "a monster that borrows pictures gets their size");
  assert.equal(atlas.mobs.junk, undefined);
  assert.equal(atlas.changes, null, "nothing to compare with yet");
  assert.doesNotThrow(() => check(atlas));
  assert.deepEqual(JSON.parse(stringify(atlas)), atlas, "the text form reads back as the same atlas");
  assert.equal(stringify(atlas).split("\n").filter((l) => l.includes('"id":')).length, 3, "one map a line");
});

await test("a newer dump lists what the game update changed", () => {
  const old = buildAtlas(dump(), { version: "1.1.0.0-20261209", built: "t0" });
  const now = dump();
  now.mapNames.Victoria["010000011"] = { streetName: "Hidden Street", mapName: "Lightless Hollow" };
  now.maps["010000011"] = { info: { mapMark: "ForgottenHollow" }, life: life("0000060") };
  now.mobNames[60] = { name: "Glowshroom" };
  now.mobs["0000060"] = { info: { level: 39 }, stand: { 0: box(36, 36) } };
  now.maps["010000007"].life = life("0000020", "0000010");
  now.mapNames.Victoria["010000008"].mapName = "The Tomb of Mushmom";
  delete now.mapNames.Victoria["010000009"];
  const atlas = buildAtlas(now, { version: "1.1.0.0-20261217", built: "t1", previous: old });
  assert.deepEqual(atlas.changes, {
    from: "1.1.0.0-20261209",
    newMaps: [{ id: "010000011", name: "Lightless Hollow", street: "Hidden Street", mark: "ForgottenHollow" }],
    removedMaps: [{ id: "010000009", name: "A name with no map file", street: "Hidden Street" }],
    renamedMaps: [{ id: "010000008", name: "The Tomb of Mushmom", street: "Dungeon", mark: "Dungeon", was: "The Grave of Mushmom" }],
    changedSpawns: [{ id: "010000007", name: "Pig Beach", street: "Victoria Road", mark: "Rith" }],
    newMobs: [{ id: "0000060", name: "Glowshroom" }],
  });
  assert.deepEqual(atlas.history, [{ version: "1.1.0.0-20261217", built: "t1", newMaps: 1, removedMaps: 1, changedSpawns: 1, newMobs: 1 }]);
  assert.deepEqual(diff(old, old), { from: old.version, newMaps: [], removedMaps: [], renamedMaps: [], changedSpawns: [], newMobs: [] });

  const again = buildAtlas(now, { version: "1.1.0.0-20261217", built: "t2", previous: atlas });
  assert.deepEqual([again.changes, again.history], [atlas.changes, atlas.history], "building the same dump again keeps the news of the update");
  assert.throws(() => check({ ...atlas, maps: [{ id: "010000007", name: "x", mobs: { "0000099": 1 } }] }), /unknown monster/);
  assert.throws(() => check({ ...atlas, format: 7 }), /format/);
});

await test("pictures are matched by name, the closest size wins, and known matches are not asked again", async () => {
  const d = dump();
  const atlas = buildAtlas(d, { version: "v", built: "t" });
  const list = [
    { id: 100100, name: "Snail", level: 1 }, { id: 9500001, name: "snail", level: 1 },
    { id: 1210100, name: "Pig", level: 7 },
    { id: 5220000, name: "King Clang", level: 55, isBoss: true }, { id: 5220001, name: "King Clang", level: 55, isBoss: true },
    { id: 6300005, name: "Zombie Mushmom", level: 65, isBoss: true },
  ];
  const sizes = { 100100: [37, 26], 9500001: [37, 26], 1210100: [300, 300], 5220000: [231, 194], 5220001: [142, 131], 6300005: [118, 99] };
  const asked = [];
  const size = async (id) => { asked.push(id); return { w: sizes[id][0], h: sizes[id][1] }; };
  const art = await matchArt(d, atlas.mobs, { list, size });
  assert.deepEqual(art, { "0000010": 100100, "0000030": 6300005, "0000050": 5220001 },
    "the small King Clang gets the small picture; a Pig picture four times the size is another monster");
  assert.ok(!asked.includes(9500001), "a close match ends the search");

  asked.length = 0;
  sizes[1210100] = [71, 47];
  const next = await matchArt(d, atlas.mobs, { list, size, known: { "0000010": { name: "Snail", art: 100100 }, "0000030": { name: "Renamed", art: 1 } } });
  assert.deepEqual(next, { "0000010": 100100, "0000020": 1210100, "0000030": 6300005, "0000040": 1210100, "0000050": 5220001 }, "a borrowed picture follows its owner");
  assert.ok(!asked.includes(100100) && asked.includes(6300005), "known matches are kept, unless the monster was renamed");
  assert.deepEqual(await matchArt(d, atlas.mobs, { list, size: async () => { throw new Error("offline"); } }), {}, "no pictures is not an error");
});

await test("the atlas in this repository is whole", async () => {
  const atlas = check(JSON.parse(await readFile(new URL("../../data/atlas.json", import.meta.url), "utf8")));
  assert.ok(atlas.maps.length > 300 && Object.keys(atlas.mobs).length > 100);
  const grave = atlas.maps.find((m) => m.name === "The Grave of Mushmom");
  assert.equal(grave.mark, "Dungeon");
  assert.ok(Object.keys(grave.mobs).some((id) => atlas.mobs[id].boss), "its boss is on the list");
  assert.ok(atlas.maps.every((m) => !m.mobs || Object.keys(m.mobs).length > 0));
});

console.log(`\n${passed} tests passed`);
