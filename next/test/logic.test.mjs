// Run: node next/test/logic.test.mjs
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { changeRatio, colorBox, hasNameTag, colorRatio, dilate, findBlobs, findMatches, shrink, toGray } from "../src/vision.js";
import { TYPES, Tracker, gameScale, newDetector } from "../src/detectors.js";
import { youtubeId } from "../src/song.js";
import { ShotPlan, shotName } from "../src/shots.js";
import { Notifier, discordBody, fill, validWebhook } from "../src/notify.js";
import { MapData, indexMaps, matchMap, reference, similarity, spriteSize, worldOf } from "../src/mapinfo.js";
import { ELSEWHERE, TOWNS, townOf } from "../src/towns.js";
import { bossMaps, cast, compare, dims, limit, lineup, reach } from "../src/mapcard.js";
import { LEARN, STAGES, stage, steps } from "../src/guide.js";
import { dataDate, newsLine } from "../src/view.js";
import { artUrl } from "../src/art.js";
import { ICON_NAMES, iconMarkup } from "../src/icons.js";
import { LANGUAGES, translator } from "../src/i18n.js";
import english from "../src/lang/en.js";
import { HOME, PAGES, SITE } from "../pages/content.mjs";
import { build, pageTexts, stale } from "../tools/build-pages.mjs";
import { HEBREW, pieces, texts, unwrapped } from "../tools/scan.mjs";

let passed = 0;
async function test(name, fn) { await fn(); passed += 1; console.log("ok  ", name); }

/** An RGBA image filled with one colour. */
function image(w, h, [r, g, b] = [20, 20, 20]) {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < data.length; p += 4) data.set([r, g, b, 255], p);
  return { width: w, height: h, data };
}
function rect(img, x, y, w, h, [r, g, b]) {
  for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) img.data.set([r, g, b, 255], (yy * img.width + xx) * 4);
}
/** A 12x12 icon: bright square with a dark cross, on the background. */
function stamp(img, x, y) {
  rect(img, x + 1, y + 1, 10, 10, [240, 200, 40]);
  rect(img, x + 5, y + 2, 2, 8, [90, 60, 0]);
  rect(img, x + 2, y + 5, 8, 2, [90, 60, 0]);
}
function crop(img, x, y, w, h) {
  const out = image(w, h);
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) {
    const s = ((y + yy) * img.width + x + xx) * 4;
    out.data.set(img.data.subarray(s, s + 4), (yy * w + xx) * 4);
  }
  return out;
}
function noise(img, amount) {
  let seed = 7;
  for (let p = 0; p < img.data.length; p += 4) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const d = (seed % (2 * amount + 1)) - amount;
    for (let c = 0; c < 3; c++) img.data[p + c] = Math.max(0, Math.min(255, img.data[p + c] + d));
  }
}

const scene = image(200, 80);
const places = [[10, 10], [60, 30], [150, 60]];
for (const [x, y] of places) stamp(scene, x, y);
const tpl = toGray(crop(scene, 10, 10, 12, 12));

await test("gray conversion keeps size and brightness order", () => {
  const g = toGray(image(3, 2, [255, 255, 255]));
  assert.deepEqual([g.w, g.h, g.data.length], [3, 2, 6]);
  assert.ok(g.data[0] >= 254 && toGray(image(1, 1, [0, 0, 0])).data[0] === 0);
});

await test("finds each appearance once, at the right place", () => {
  const hits = findMatches(toGray(scene), tpl);
  assert.deepEqual(hits.map((h) => [h.x, h.y]).sort((a, b) => a[0] - b[0]), places);
  assert.ok(hits.every((h) => h.score === 1));
});

await test("still finds them with noise, and nothing in an empty image", () => {
  const noisy = crop(scene, 0, 0, 200, 80);
  noise(noisy, 12);
  assert.equal(findMatches(toGray(noisy), tpl, { threshold: 0.9 }).length, 3);
  assert.equal(findMatches(toGray(image(200, 80)), tpl).length, 0);
  assert.equal(findMatches(toGray(image(5, 5)), tpl).length, 0, "region smaller than the template");
});

await test("a different icon is not counted", () => {
  const other = image(200, 80);
  rect(other, 30, 30, 12, 12, [60, 120, 255]);
  assert.equal(findMatches(toGray(other), tpl).length, 0);
});

await test("touching icons are counted separately", () => {
  const row = image(100, 20);
  stamp(row, 4, 4); stamp(row, 16, 4); stamp(row, 28, 4);
  assert.equal(findMatches(toGray(row), tpl).length, 3);
});

await test("colour share and change share", () => {
  const bar = image(100, 10, [60, 10, 10]);
  rect(bar, 0, 0, 37, 10, [224, 32, 32]);
  assert.equal(Math.round(colorRatio(bar, [224, 32, 32], 30) * 100), 37);
  const a = toGray(image(10, 10));
  const moved = image(10, 10); rect(moved, 0, 0, 10, 3, [250, 250, 250]);
  assert.equal(changeRatio(a, toGray(moved)), 0.3);
  assert.equal(changeRatio(null, a), 0, "no previous frame yet");
});

await test("detector types return a value through one interface", () => {
  const t = { ...newDetector("template"), template: tpl };
  const out = TYPES.template.run(t, scene, {});
  assert.equal(out.value, 3);
  assert.deepEqual(out.boxes[0], { x: out.boxes[0].x, y: out.boxes[0].y, w: 12, h: 12 });
  assert.equal(TYPES.template.run(newDetector("template"), scene, {}).value, 0, "no template yet");
  const c = { ...newDetector("color"), color: [240, 200, 40], tolerance: 20 };
  assert.ok(TYPES.color.run(c, scene, {}).value > 0);
  const ch = newDetector("change"); const mem = {};
  assert.equal(TYPES.change.run(ch, scene, mem).value, 0);
  assert.equal(TYPES.change.run(ch, image(200, 80), mem).value > 0, true);
  assert.equal(TYPES.color.key({ trigger: 50 }, 49), 0);
  assert.equal(TYPES.color.key({ trigger: 50 }, 50), 1);
});

await test("the tracker ignores flicker and counts every increase", () => {
  const t = new Tracker(2);
  const events = [0, 0, 1, 0, 0, 2, 2, 2, 3, 3, 1, 1, 2, 2].map((v) => t.push(v)).filter(Boolean);
  assert.deepEqual(events.map((e) => [e.from, e.to, e.added]), [[0, 2, 2], [2, 3, 1], [3, 1, 0], [1, 2, 1]]);
  assert.equal(t.count, 4);
  const late = new Tracker(2);
  [3, 3, 3].forEach((v) => late.push(v));
  assert.equal(late.count, 0, "what was already on screen at the start is the baseline");
});

await test("blobs are found with their size", () => {
  const w = 20, h = 10, mask = new Uint8Array(w * h);
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [10, 5], [11, 5], [12, 5], [12, 6], [19, 9]]) mask[y * w + x] = 1;
  assert.deepEqual(findBlobs(mask, w, h, 2), [{ x: 10, y: 5, w: 3, h: 2, area: 4 }, { x: 1, y: 1, w: 2, h: 2, area: 3 }]);
  assert.equal(shrink({ w: 4, h: 2, data: Uint8Array.from([0, 100, 200, 200, 100, 0, 200, 200]) }, 2).data.join(), "50,200");
  assert.equal(dilate(Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]), 3, 3).join(""), "010111010");
});

await test("a giant among small monsters is counted once per arrival", () => {
  const det = { ...newDetector("outlier") };
  const mem = {};
  const tracker = new Tracker(TYPES.outlier.stableFrames);
  let now = 0;
  /** One frame: small 8x8 monsters that move, an optional 30x30 giant, optional camera shift. */
  const frame = (i, giantAt = null, shift = 0) => {
    const img = image(300, 120, [30, 40, 60]);
    for (let x = 0; x < 300; x += 50) rect(img, (x + shift) % 300, 100, 20, 20, [70, 90, 110]); // scenery
    for (let m = 0; m < 4; m++) rect(img, 10 + m * 70 + ((i * (3 + m)) % 40), 20 + m * 12, 8, 8, [200, 120, 255]);
    if (giantAt !== null) rect(img, giantAt, 60, 30, 30, [255, 90, 60]);
    now += 200;
    const out = TYPES.outlier.run(det, img, mem, now);
    tracker.push(TYPES.outlier.key(det, out.value));
    return out;
  };
  let out;
  for (let i = 0; i < 30; i++) out = frame(i);
  assert.match(out.info, /לפי מה שנראה על המסך/, "the usual size was learned from the screen");
  assert.equal(out.value, 0);
  assert.equal(tracker.count, 0, "small monsters alone are never counted");

  for (let i = 30; i < 45; i++) out = frame(i, 250 - (i - 30) * 6); // the giant walks in
  assert.equal(out.value, 1);
  assert.equal(out.boxes.length, 1);
  assert.ok(out.boxes[0].w >= 28 && out.boxes[0].w <= 40, `box width ${out.boxes[0].w}`);
  assert.equal(tracker.count, 1);

  for (let i = 45; i < 75; i++) out = frame(i, 160); // it stands still for 6 seconds
  assert.equal(tracker.count, 1, "standing still is not a second arrival");
  for (let i = 75; i < 85; i++) out = frame(i, 160 + (i - 75) * 5); // and walks again
  assert.equal(tracker.count, 1);

  for (let i = 85; i < 220; i++) out = frame(i); // gone for longer than the hold time
  assert.equal(out.value, 0);
  for (let i = 220; i < 235; i++) out = frame(i, 20 + (i - 220) * 6); // a second giant
  assert.equal(tracker.count, 2);

  for (let i = 235; i < 400; i++) out = frame(i);
  out = frame(400, null, 25); // the camera jumps: everything changes at once
  assert.match(out.info, /המסך זז/);
  for (let i = 401; i < 430; i++) out = frame(i, null, 25);
  assert.equal(tracker.count, 2, "a camera move is not a giant");
});

/** A scene with regular monsters of one size and an optional visitor of another. */
function sizeRun(det, world, visitor) {
  const mem = {};
  const tracker = new Tracker(TYPES.outlier.stableFrames);
  let now = 0, out;
  for (let i = 0; i < 70; i++) {
    const img = image(320, 160, [30, 40, 60]);
    for (let m = 0; m < 3; m++) rect(img, 10 + m * 90 + ((i * (3 + m)) % 40), 10 + m * 4, 20, 20, [200, 120, 255]);
    if (visitor && i >= 40) rect(img, 280 - (i - 40) * 6, 90, visitor.w, visitor.h, [255, 90, 60]);
    now += 200;
    out = TYPES.outlier.run(det, img, mem, now, world);
    tracker.push(TYPES.outlier.key(det, out.value));
  }
  return { count: tracker.count, out };
}

await test("the default is 20%: bigger by a quarter counts, by a tenth does not", () => {
  const det = newDetector("outlier");
  assert.equal(det.percent, 20);
  assert.equal(sizeRun(det, null, { w: 26, h: 26 }).count, 1, "30% bigger than 20 pixels");
  assert.equal(sizeRun(det, null, { w: 22, h: 22 }).count, 0, "10% bigger");
  assert.equal(sizeRun(det, null, { w: 44, h: 20 }).count, 0, "two regular ones side by side: wide, not tall");
  assert.equal(sizeRun({ ...det, percent: 50 }, null, { w: 26, h: 26 }).count, 0, "a higher percent is stricter");
});

await test("the map's monster sizes set the bar when they are bigger than what is seen", () => {
  const det = newDetector("outlier");
  const world = { ref: { w: 40, h: 40 }, refName: "Pig", frameScale: 1 };
  assert.equal(sizeRun(det, world, { w: 30, h: 30 }).count, 0, "smaller than the map's biggest regular monster");
  const hit = sizeRun(det, world, { w: 52, h: 52 });
  assert.equal(hit.count, 1, "30% bigger than it");
  assert.match(hit.out.info, /Pig/);
  assert.equal(sizeRun({ ...det, scale: 2 }, world, { w: 52, h: 52 }).count, 0, "game shown at double size: the bar doubles too");
});

// The map this was found on, 19.12.2026: The Grave of Mushmom, as the game data has it.
const GRAVE = { id: "010005078", mobs: [
  { id: "0700002", name: "Zombie Mushmom", boss: true, level: 55, w: 119, h: 99, count: 1 },
  { id: "0000021", name: "Zombie Mushroom", boss: false, level: 24, w: 63, h: 58, count: 13 },
  { id: "0000034", name: "Jr. Boogie 2", boss: false, level: 35, w: 45, h: 34, count: 2 } ] };

await test("a map's boss is counted on sight unless the user unticks it; then it is a regular monster", () => {
  assert.deepEqual(worldOf(GRAVE), {
    ref: { w: 63, h: 58 }, refName: "Zombie Mushroom", mapId: "010005078",
    mobs: [{ w: 63, h: 58 }, { w: 45, h: 34 }],
    bosses: [{ id: "0700002", name: "Zombie Mushmom", w: 119, h: 99 }] });
  const unticked = worldOf(GRAVE, new Set(["0700002"]));
  assert.deepEqual([unticked.ref, unticked.bosses, unticked.mobs.length], [{ w: 119, h: 99 }, [], 3], "the boss is the bar now, and nothing is counted by name");
  const alone = worldOf({ id: "x", mobs: [GRAVE.mobs[0]] });
  assert.deepEqual([alone.ref, alone.bosses, alone.mobs], [{ w: 119, h: 99 }, [], []], "with no regular monster to compare with, the boss is the bar");
  assert.equal(worldOf({ id: "y", mobs: [{ id: "1", name: "?", boss: false, w: 0, h: 0, count: 1 }] }), null, "no sizes, nothing to tell");
});

await test("a boss is counted by its own size, though pairs of regular monsters have raised what is usual on screen", () => {
  /**
   * 640x480, the game at its own size. Regular monsters (63x58) walk on three
   * rows; two of them walk side by side, as they keep doing in the game, and
   * that pair is a quarter of everything seen. The boss (119x99) walks alone.
   */
  const run = (world, { boss = [60, 110], hop = null } = {}, frames = 110) => {
    const det = { ...newDetector("outlier") }, mem = {}, tracker = new Tracker(TYPES.outlier.stableFrames);
    let now = 0, out, counted = null, barBefore = null;
    for (let i = 0; i < frames; i++) {
      const img = image(640, 480, [30, 40, 60]);
      const mob = (x, y, w = 63, h = 58) => i >= 2 && rect(img, Math.round(x), y, w, h, [200, 120, 255]); // the first looks are of the empty map
      mob(20 + (i * 6) % 240, 40);
      const pair = 300 + (i * 4) % 120;
      mob(pair, 140); mob(pair + 63, 140);
      mob(520 - (i * 5) % 200, 220);
      mob(40 + (i * 3) % 100, 304, 45, 34);
      if (hop && i >= hop[0] && i < hop[1]) mob(pair + 30, 100); // one more hops over the pair: tall and wide for a moment
      if (i >= boss[0] && i < boss[1]) rect(img, 40 + (i - boss[0]) * 5, 360, 119, 99, [120, 150, 175]);
      out = TYPES.outlier.run(det, img, mem, (now += 200), world && { ...world, frameScale: 1 });
      const change = tracker.push(TYPES.outlier.key(det, out.value));
      if (i === boss[0] - 1) barBefore = { w: out.ref.w * 1.2, h: out.ref.h * 1.2, scale: out.gameScale, info: out.info };
      if (change?.added && counted === null) counted = i;
    }
    return { count: tracker.count, counted, barBefore, out };
  };

  const told = run(worldOf(GRAVE));
  assert.ok(Math.abs(told.barBefore.scale - 1) < 0.08, `the game's size on screen was worked out: ${told.barBefore.scale}`);
  assert.ok(told.barBefore.w > 119, `the pairs raised the bar for width to ${Math.round(told.barBefore.w)}, above the boss's 119`);
  assert.match(told.barBefore.info, /הבוס Zombie Mushmom נספר מגודל 10\d×8\d/);
  assert.equal(told.count, 1, "the boss is counted once");
  assert.ok(told.counted >= 60 + 7 && told.counted <= 60 + 14, `within three seconds of showing up, not at first sight: frame ${told.counted}`);

  const { bosses, ...asItWas } = worldOf(GRAVE);
  assert.equal(run(asItWas).count, 0, "the rule for things bigger than usual does not count it alone: that was the fault");
  assert.equal(run(worldOf(GRAVE, new Set(["0700002"]))).count, 0, "unticked by the user, the boss is a regular monster");
  assert.equal(run(worldOf(GRAVE), { boss: [200, 200], hop: [60, 66] }).count, 0, "a monster hopping over a pair is as big as the boss for a second, and is not counted");
  assert.equal(run(worldOf(GRAVE), { boss: [60, 80] }, 220).count, 1, "gone and not back: one count");
  assert.equal(run(worldOf(GRAVE), { boss: [60, 80] }, 220).out.value, 0, "and the reading goes back to nothing");

  // A boss barely bigger than the regular monsters cannot be told from them by size.
  const small = run({ ...worldOf(GRAVE), bosses: [{ id: "x", name: "Small Boss", w: 76, h: 70 }] }, { boss: [200, 200] });
  assert.equal(small.count, 0, "regular monsters are not taken for a boss that is hardly bigger than they are");
  assert.match(small.out.info, /הבוס Small Boss קרוב בגודלו למפלצות הרגילות/);
});

await test("text read from the screen finds the right map", () => {
  const maps = indexMaps([
    { id: 1, name: "Henesys", streetName: "Victoria Road" },
    { id: 2, name: "Henesys Hunting Ground I", streetName: "Victoria Road" },
    { id: 3, name: "Henesys Hunting Ground II", streetName: "Victoria Road" },
    { id: 4, name: "The Forest of Golem", streetName: "Hidden Street" },
    { id: 5, name: "The Forest of Golem", streetName: "Sleepywood" },
    { id: 6, name: "", streetName: "x" },
  ]);
  assert.equal(similarity("abc", "abc"), 1);
  assert.equal(matchMap(["Victoria Road", "Henesys Hunting Ground I"], maps).map.id, 2);
  assert.equal(matchMap(["Victoria Road", "Henesys Hunting Ground II"], maps).map.id, 3);
  assert.equal(matchMap(["Vlctoria Road", "Henesys Huntlng Ground l", "@ 123 ##"], maps).map.id, 2, "small reading mistakes");
  assert.equal(matchMap(["Victoria Road - Henesys Hunting Ground II [x]"], maps).map.id, 3, "name inside a longer line; the longer name wins");
  assert.equal(matchMap(["Henesys"], maps).map.id, 1);
  const golem = matchMap(["Sleepywood", "The Forest of Golem"], maps);
  assert.equal(golem.map.id, 5, "the street breaks a tie between maps with one name");
  assert.equal(golem.same, 2);
  assert.equal(matchMap(["HP 100/100", "Lv. 12", "EXP"], maps), null, "other text on screen is not a map");
  assert.equal(matchMap([], maps), null);
});

await test("a map's monsters are loaded from the newest dump, and bosses are not the bar", async () => {
  const calls = [];
  const box = (w, h) => ({ _canvas: true, lt: { _x: -w / 2, _y: -h }, rb: { _x: w / 2, _y: 0 } });
  const files = {
    "v/": [{ type: "dir", name: "1.1.0.0-20261108" }, { type: "dir", name: "1.2.0.0-20261217" }, { type: "dir", name: "1.1.0.0-20261209" }, { type: "file", name: "README.md" }],
    "String/Map.img.json": { Victoria: { "010000007": { streetName: "Street", mapName: "Test Map" } }, Ossyria: {} },
    "String/Mob.img.json": { 10: { name: "Snail" }, 20: { name: "Pig" }, 30: { name: "Mano" }, 40: { name: "Dark Pig" } },
    "Map/Map/Map0/010000007.img.json": { life: {
      0: { type: "m", id: "0000010" }, 1: { type: "m", id: "0000010" }, 2: { type: "n", id: "0000020" },
      3: { type: "m", id: "0000020" }, 4: { type: "m", id: "0000030" }, 5: { type: "m", id: "0000040" } } },
    "Mob/0000010.img.json": { info: { level: "1" }, stand: { 0: box(36, 26) }, move: { 0: box(90, 90) } },
    "Mob/0000020.img.json": { info: { level: "7" }, fly: { 0: box(60, 40), 1: box(58, 45) } },
    "Mob/0000030.img.json": { info: { level: "20", boss: 1 }, stand: { 0: box(200, 180) } },
    "Mob/0000040.img.json": { info: { level: "9", link: "0000020" } },
  };
  const store = new Map();
  const data = new MapData({
    raw: "r", versions: "v/",
    fetchJson: async (url) => {
      calls.push(url);
      const key = url === "v/" ? url : url.replace("r/1.2.0.0-20261217/", "");
      if (key.endsWith("/010000008.img.json")) throw new Error("404 from the server");
      if (key.endsWith("/010000009.img.json")) throw new Error("500 from the server");
      if (!(key in files)) throw new Error("unexpected " + url);
      return files[key];
    },
    store: { get: (k) => store.get(k), set: (k, v) => store.set(k, v) },
  });
  assert.equal(await data.version(), "1.2.0.0-20261217", "the newest dump by date");
  assert.deepEqual((await data.maps()).map((m) => [m.id, m.name, m.street]), [["010000007", "Test Map", "Street"]]);
  const info = await data.load("010000007");
  assert.deepEqual(info.mobs.map((m) => [m.name, m.count, m.w, m.h, m.level, m.boss]),
    [["Mano", 1, 200, 180, 20, true], ["Pig", 1, 60, 45, 7, false], ["Dark Pig", 1, 60, 45, 9, false], ["Snail", 2, 36, 26, 1, false]]);
  assert.deepEqual(info.ref, { w: 60, h: 45, name: "Pig" });
  assert.equal(info.name, "Test Map");
  const before = calls.length;
  assert.deepEqual(await data.load("010000007"), info);
  assert.equal(calls.length, before, "the second time comes from the store, with no requests");
  const missing = await data.load("010000008");
  assert.deepEqual([missing.mobs, missing.ref], [[], null], "a name without a map file is a map with no monsters");
  await assert.rejects(data.load("010000009"), /500/, "any other failure is still reported");
  assert.equal(spriteSize({ info: {} }), null);
  assert.equal(reference([{ w: 9, h: 9, boss: true, name: "B" }]).name, "B", "a map with only bosses uses them");
  assert.equal(reference([]), null);

  const offline = new MapData({ versions: "v/", fetchJson: async () => { throw new Error("offline"); } });
  assert.equal(await offline.version(), "1.1.0.0-20261217", "a known dump is used when the list cannot be read");
});

await test("a count becomes one Discord message, and only to a Discord webhook", async () => {
  const url = "https://discord.com/api/webhooks/123456/abc-DEF_1";
  assert.ok(validWebhook(url));
  assert.ok(validWebhook("https://discordapp.com/api/webhooks/1/a"));
  for (const bad of ["", "http://discord.com/api/webhooks/1/a", "https://evil.example/api/webhooks/1/a", "https://discord.com.evil.example/api/webhooks/1/a", url + "/../x", url + "?wait=1"]) assert.ok(!validWebhook(bad), bad);

  const event = { name: "חריג גודל 1", map: "Victoria Road · Henesys", count: 3, time: "2026-12-18T10:00:00Z" };
  assert.equal(fill("{name} @ {map} #{count} {other}", event), "חריג גודל 1 @ Victoria Road · Henesys #3 {other}");
  assert.match(fill("{map}", { ...event, map: "" }), /לא מזוהה/);
  assert.deepEqual(discordBody({ text: "@everyone {name}", here: false }, event).allowed_mentions, { parse: [] }, "no pings unless asked");
  assert.match(discordBody({ text: "x", here: true }, event).content, /^@here x$/);

  const sent = [];
  const n = new Notifier(async (to, body) => { sent.push([to, body]); return { ok: true, status: 204 }; }, { url, quiet: 30 });
  assert.equal(await n.send(event, { now: 1000 }), "sent");
  assert.equal(await n.send(event, { now: 20000 }), "quiet", "a second one inside the quiet time is dropped");
  assert.equal(await n.send(event, { now: 20000, force: true }), "sent", "the test button always sends");
  assert.equal(await n.send(event, { now: 60000 }), "sent");
  assert.equal(sent.length, 3);
  const fresh = new Notifier(async () => ({ ok: true }), { url, quiet: 30 });
  await fresh.send(event, { now: 0, force: true });
  assert.equal(await fresh.send(event, { now: 1000 }), "sent", "a test message does not start the quiet time");
  assert.equal(sent[0][0], url);
  n.settings.on = false;
  assert.equal(await n.send(event, { now: 999999 }), "off");
  assert.equal(await new Notifier(async () => ({ ok: true }), { url: "https://example.com/x" }).send(event), "no-address");
  assert.equal(await new Notifier(async () => ({ ok: false, status: 404 }), { url }).send(event), "failed: 404");
  assert.equal(await new Notifier(async () => { throw new Error("offline"); }, { url }).send(event), "failed: offline");

  // Screenshots: one message each, picture attached, no quiet time, no pings.
  const shotsSent = [];
  const withShots = new Notifier(async (to, body, file) => { shotsSent.push([body, file]); return { ok: true, status: 200 }; }, { url, quiet: 30, here: true });
  const file = { blob: "picture-bytes", name: "a.jpg" };
  assert.equal(await withShots.sendShot(file, "📷 map · 1"), "sent");
  assert.equal(await withShots.sendShot(file, "📷 map · 2"), "sent", "five seconds later: still sent");
  assert.equal(shotsSent.length, 2);
  assert.deepEqual(shotsSent[0][1], file);
  assert.deepEqual(shotsSent[0][0].allowed_mentions, { parse: [] });
  assert.equal(shotsSent[0][0].content, "📷 map · 1");
  withShots.settings.shots = false;
  assert.equal(await withShots.sendShot(file, "x"), "off");
  assert.equal(await new Notifier(async () => ({ ok: true }), { url: "" }).sendShot(file, "x"), "no-address");
  assert.equal(await new Notifier(async () => ({ ok: false, status: 413 }), { url }).sendShot(file, "x"), "failed: 413");
});

await test("an alert gives a picture at once, then every 5 seconds for 20 seconds", () => {
  const plan = new ShotPlan();
  assert.deepEqual([plan.settings.every, plan.settings.duration], [5, 20]);
  const run = (p, from, to, alerts) => {
    const taken = [];
    for (let t = from; t <= to; t += 200) { // one check per frame
      if (alerts.includes(t)) p.trigger(t);
      if (p.due(t)) taken.push(t / 1000);
    }
    return taken;
  };
  assert.deepEqual(run(plan, 0, 60000, [1000]), [1, 6, 11, 16, 21]);
  assert.equal(plan.active, false);
  assert.deepEqual(run(plan, 100000, 160000, [100000, 112000]), [100, 105, 110, 115, 120, 125, 130], "a second alert makes the series longer, not double");
  assert.equal(plan.series, 2);
  assert.deepEqual(run(new ShotPlan({ every: 2, duration: 4 }), 0, 20000, [0]), [0, 2, 4]);
  assert.deepEqual(run(new ShotPlan({ duration: 0 }), 0, 20000, [0]), [0], "no duration: only the picture of the alert itself");
  assert.deepEqual(run(new ShotPlan({ on: false }), 0, 20000, [0]), []);
  const paused = new ShotPlan();
  paused.trigger(0);
  assert.ok(paused.due(0));
  assert.ok(paused.due(17000), "frames stopped for a while");
  assert.ok(!paused.due(17200), "no burst to catch up");

  const at = new Date(2026, 11, 18, 9, 5, 7);
  assert.equal(shotName(at, "Victoria Road · Henesys Hunting Ground I", 3, "jpeg"), "2026-12-18_09-05-07_Victoria-Road-Henesys-Hunting-Ground-I_03.jpg");
  assert.equal(shotName(at, "", 1, "png"), "2026-12-18_09-05-07_01.png");
  assert.ok(!/[\\/:*?"<>|]/.test(shotName(at, 'a/b\\c:d*e?"<>|', 1, "png")));
});

await test("the map label box is found by its colour, text on it included", () => {
  const img = image(300, 120, [100, 85, 30]);
  rect(img, 0, 0, 300, 20, [243, 243, 243]); // window title bar
  rect(img, 6, 30, 140, 28, [164, 187, 203]); // the label box
  for (let x = 40; x < 130; x += 6) rect(img, x, 36, 3, 16, [255, 255, 255]); // white letters on it
  rect(img, 200, 90, 6, 6, [164, 187, 203]); // a speck of the same colour elsewhere
  rect(img, 6, 58, 3, 50, [164, 187, 203]); // the frame of the minimap under it: thin arms of the same colour
  rect(img, 143, 58, 3, 50, [164, 187, 203]);
  rect(img, 6, 106, 140, 3, [164, 187, 203]);
  const box = colorBox(img, [164, 187, 203]);
  assert.ok(Math.abs(box.x - 6) <= 2 && Math.abs(box.y - 30) <= 2 && Math.abs(box.w - 140) <= 4 && Math.abs(box.h - 28) <= 4, JSON.stringify(box));
  assert.equal(colorBox(image(100, 50, [10, 10, 10]), [164, 187, 203]), null);
});

await test("a YouTube video id is read out of any kind of link", () => {
  const id = "VjUnqai3WYk";
  for (const link of [id, `https://www.youtube.com/watch?v=${id}`, `youtube.com/watch?v=${id}&t=30s`, `https://youtu.be/${id}?si=abc`, `https://m.youtube.com/shorts/${id}`,
    `https://www.youtube.com/embed/${id}`, `https://music.youtube.com/watch?v=${id}&list=x`, `https://mp3cow.com/?v=${id}`]) assert.equal(youtubeId(link), id, link);
  for (const bad of ["", "hello", "https://example.com/", "https://youtu.be/short", "https://www.youtube.com/watch?v=too-long-to-be-an-id", "https://www.youtube.com/channel/abcdefghijk"]) assert.equal(youtubeId(bad), null, bad);
});

await test("a game drawn enlarged on screen does not turn regular monsters into giants", () => {
  // The map says its monsters are 10 pixels a side; on screen the game is drawn twice as big (20).
  const world = { ref: { w: 10, h: 10 }, refName: "Pig", frameScale: 1, mobs: [{ w: 10, h: 10 }] };
  const det = newDetector("outlier");
  const calm = sizeRun(det, world, null);
  assert.equal(calm.count, 0, "regular monsters alone never count, whatever the enlargement");
  assert.ok(Math.abs(calm.out.gameScale - 2) < 0.25, `enlargement found: ${calm.out.gameScale}`);
  assert.match(calm.out.info, /מוגדל פי/);
  assert.equal(sizeRun(det, world, { w: 30, h: 30 }).count, 1, "one that is half as big again still counts");
  assert.equal(sizeRun(det, world, { w: 22, h: 22 }).count, 0);

  // Nothing is counted while the usual size is still being learned.
  const mem = {};
  let early = 0;
  for (let i = 0; i < 8; i++) {
    const img = image(320, 160, [30, 40, 60]);
    rect(img, 40 + i * 9, 40, 60, 60, [255, 90, 60]);
    early += TYPES.outlier.run(det, img, mem, i * 200, world).value;
  }
  assert.equal(early, 0);

  assert.equal(gameScale([1, 2, 3]), null, "too few votes");
  assert.ok(Math.abs(gameScale([...Array(40).fill(1.9), ...Array(15).fill(1.2), ...Array(10).fill(2.9)]) - 1.9) < 0.05);
  assert.equal(gameScale(Array.from({ length: 60 }, (_, i) => 0.5 + i * 0.07)), null, "votes that agree on nothing");
});

/** A name tag as the game draws it: a dark strip with a line of small white letters. */
function nameTag(img, x, y, w = 50) {
  rect(img, x, y, w, 11, [15, 15, 15]);
  for (let lx = x + 4; lx < x + w - 4; lx += 4) rect(img, lx, y + 2, 2, 7, [255, 255, 255]);
}

await test("a name tag is found under a player and not on monsters", () => {
  const img = image(300, 200, [0, 0, 0]);
  rect(img, 40, 40, 30, 60, [200, 150, 90]); // a player's body
  nameTag(img, 30, 101);
  rect(img, 150, 40, 45, 40, [255, 255, 255]); // a white ghost on a black map
  rect(img, 220, 40, 50, 60, [240, 240, 240]); // a striped monster: white stripes over its whole height
  for (let x = 224; x < 268; x += 6) rect(img, x, 40, 3, 60, [20, 20, 20]);
  assert.ok(hasNameTag(img, { x: 28, y: 38, w: 56, h: 78 }), "the player");
  assert.ok(!hasNameTag(img, { x: 148, y: 38, w: 49, h: 44 }), "the ghost");
  assert.ok(!hasNameTag(img, { x: 218, y: 38, w: 54, h: 64 }), "stripes over the whole body are not a tag");
  assert.ok(!hasNameTag(img, { x: 100, y: 120, w: 40, h: 40 }), "empty ground");
});

await test("players are ignored: a big one is no giant, and they are counted apart", () => {
  const det = newDetector("outlier");
  const run = (withTag, ignore = true) => {
    const mem = {};
    const tracker = new Tracker(TYPES.outlier.stableFrames);
    let now = 0, out;
    for (let i = 0; i < 80; i++) {
      const img = image(320, 200, [30, 40, 60]);
      for (let m = 0; m < 3; m++) rect(img, 10 + m * 90 + ((i * (3 + m)) % 40), 10 + m * 4, 20, 20, [200, 120, 255]);
      if (i >= 45) { // a visitor far bigger than the monsters walks in
        const x = 250 - (i - 45) * 5;
        rect(img, x, 80, 40, 70, [255, 150, 60]);
        if (withTag) nameTag(img, x - 5, 151);
      }
      now += 200;
      out = TYPES.outlier.run({ ...det, ignorePlayers: ignore }, img, mem, now);
      tracker.push(TYPES.outlier.key(det, out.value));
    }
    return { count: tracker.count, players: out.players };
  };
  assert.deepEqual(run(true), { count: 0, players: 1 }, "with a name tag: a player, not a giant");
  assert.equal(run(false).count, 1, "the same size without a tag: a giant");
  assert.equal(run(false).players, 0);
  assert.equal(run(true, false).count, 1, "with the option off, players count like anything else");
});

// ---------- The redesign: emblems, the map card, the guide, the site's own data snapshot ----------
// This folder is the next version, kept beside the live one until it replaces
// it. The paths below reach out of it: to the data file, and to the live code.

const atlas = JSON.parse(await readFile(new URL("../../data/atlas.json", import.meta.url), "utf8"));

await test("every town in the game data has an emblem, and an unknown one gets the compass", () => {
  const marks = [...new Set(atlas.maps.map((m) => m.mark).filter(Boolean))];
  assert.ok(marks.length >= 10, "the data names the towns");
  for (const mark of marks) assert.ok(townOf(mark), `an emblem for ${mark}`);
  for (const [mark, town] of Object.entries(TOWNS)) {
    assert.ok(town.name && /^#[0-9a-f]{6}$/.test(town.color), `${mark} has a name and a colour`);
    assert.ok(/^(<(path|circle|g)\b[^<>]*>|<\/g>)+$/.test(town.glyph), `${mark}'s emblem is a plain drawing`);
  }
  assert.equal(townOf("ANewTownAfterAnUpdate"), null);
  assert.equal(townOf(undefined), null);
  assert.equal(townOf("constructor"), null, "only the table's own rows");
  assert.ok(ELSEWHERE.glyph && ELSEWHERE.color);
  assert.ok(new Set(Object.values(TOWNS).map((t) => t.color)).size === Object.keys(TOWNS).length, "each town its own colour");
});

await test("a monster is compared with the map's regular size the way the detector counts", () => {
  const ref = { w: 63, h: 58 }; // Zombie Mushroom
  assert.deepEqual(limit(ref, 20), { w: 63 * 1.2, h: 58 * 1.2 });
  assert.deepEqual(compare({ w: 119, h: 99 }, ref, 20), { wider: 89, taller: 71, least: 71, counted: true }, "Zombie Mushmom");
  assert.equal(compare({ w: 130, h: 60 }, ref, 20).counted, false, "wide but not tall is not counted");
  assert.equal(compare({ w: 63, h: 58 }, ref, 20).counted, false);
  assert.equal(compare({ w: 76, h: 70 }, ref, 20).counted, true, "just over the limit, both ways");
  assert.equal(compare({ w: 119, h: 99 }, ref, 100).counted, false, "a higher percent raises the limit");
  assert.equal(compare({ w: 0, h: 0 }, ref, 20), null, "no size, no verdict");
  assert.equal(compare({ w: 5, h: 5 }, null, 20), null);
  assert.ok(Math.abs(reach({ w: 63, h: 58 }, ref, 20) - 1 / 1.2) < 1e-9);
  assert.ok(reach({ w: 119, h: 99 }, ref, 20) > 1.4);
  assert.equal(reach({ w: 1, h: 1 }, null, 20), null);
  assert.equal(dims(63.4, 57.6), "\u206663×58\u2069", "a size keeps its order inside right-to-left text");
});

await test("the line-up shows the bosses and the biggest regular monsters at one scale", () => {
  const mobs = [
    { name: "Zombie Mushmom", w: 119, h: 99, boss: true },
    { name: "Zombie Mushroom", w: 63, h: 58, boss: false },
    { name: "Zombie Mushroom", w: 63, h: 58, boss: false },
    { name: "Jr. Boogie 2", w: 45, h: 34, boss: false },
    { name: "No size yet", w: 0, h: 0, boss: false },
  ];
  const { regular, bosses } = cast(mobs);
  assert.deepEqual([regular.map((m) => m.name), bosses.map((m) => m.name)], [["Zombie Mushroom", "Jr. Boogie 2", "No size yet"], ["Zombie Mushmom"]]);
  const row = lineup(mobs, { w: 63, h: 58 }, 20);
  assert.deepEqual(row.items.map((i) => i.mob.name), ["Jr. Boogie 2", "Zombie Mushroom", "Zombie Mushmom"], "small to big, the boss last");
  assert.ok(row.items.every((i) => Math.abs(i.w / i.mob.w - row.k) < 1e-9 && Math.abs(i.h / i.mob.h - row.k) < 1e-9), "one scale for all");
  assert.ok(row.limit > row.regular && Math.abs(row.limit / row.regular - 1.2) < 1e-9);
  assert.ok(row.items.reduce((sum, i) => sum + i.w, 0) + 12 * (row.items.length - 1) <= 330 + 1e-9, "fits the card's width");
  assert.ok(Math.max(row.limit, ...row.items.map((i) => i.h)) <= 118 + 1e-9, "and its height");
  const far = lineup(mobs, { w: 63, h: 58 }, 200);
  assert.ok(far.limit <= 118 + 1e-9, "a far limit is still inside the picture");
  const many = Array.from({ length: 12 }, (_, i) => ({ name: `M${i}`, w: 30 + i, h: 30 + i, boss: false }));
  assert.equal(lineup(many, { w: 41, h: 41 }, 20).items.length, 6, "no more than six stand in it");
  assert.equal(lineup([{ name: "x", w: 0, h: 0 }], null, 20), null);
  assert.equal(lineup(mobs, null, 20).limit, null, "no regular size known: no lines");
});

await test("the bosses of the game come out of the data file", () => {
  const list = bossMaps(atlas);
  assert.ok(list.length >= 8, "the game has bosses");
  assert.ok(list.every(({ map, boss }) => boss.boss && map.mobs[boss.id]));
  assert.deepEqual(list.map((e) => e.boss.level ?? 0), list.map((e) => e.boss.level ?? 0).sort((a, b) => a - b), "weakest first");
  const grave = list.find((e) => e.map.name === "The Grave of Mushmom");
  assert.equal(grave?.boss.name, "Zombie Mushmom");
  assert.deepEqual(bossMaps(null), []);
  assert.equal(artUrl(6300005), "https://maplestory.io/api/GMS/83/mob/6300005/icon");
  assert.equal(artUrl(6300005, true), "https://maplestory.io/api/GMS/83/mob/6300005/render/stand");
});

await test("the guide knows where things stand and what comes next", async () => {
  const detectors = await readFile(new URL("../src/detectors.js", import.meta.url), "utf8");
  assert.ok(detectors.includes(`const LEARN = ${LEARN};`), "the guide and the detector agree on how much is learned first");
  const base = { sharing: false, demo: false, picking: false, map: null, mark: null, mapAuto: true, mapWarn: false, outliers: 0, others: 0, seen: 0, need: LEARN, bar: null, alert: false };
  const states = (f) => steps(f).map((s) => s.state).join(" ");
  assert.equal(stage(base), "idle");
  assert.equal(states(base), "now todo todo todo");
  assert.equal(steps(base)[0].action, "share");

  const shared = { ...base, sharing: true };
  assert.equal(stage(shared), "mark");
  assert.equal(states(shared), "done busy now todo", "the map is being read while the area waits to be marked");
  assert.equal(steps(shared)[2].action, "mark");
  assert.equal(steps({ ...shared, picking: true })[2].action, undefined, "while drawing, the picture itself is the next step");
  assert.deepEqual([steps({ ...shared, mapWarn: true })[1].state, steps({ ...shared, mapWarn: true })[1].action], ["warn", "pick"]);
  assert.deepEqual([steps({ ...shared, mapAuto: false })[1].state, steps({ ...shared, mapAuto: false })[1].action], ["warn", "pick"]);
  assert.equal(steps({ ...shared, demo: true })[0].title, "מסך ההדגמה פועל");

  const learning = { ...shared, map: "Henesys Hunting Ground I", mark: "Henesys", outliers: 1, seen: 12 };
  assert.equal(stage(learning), "learning");
  assert.equal(states(learning), "done done done busy");
  assert.deepEqual(steps(learning)[3].progress, [12, LEARN]);
  assert.equal(steps(learning)[1].mark, "Henesys", "a known map carries its town's emblem");
  assert.equal(steps({ ...learning, mark: null })[1].mark, "", "a map without a town still gets one (the compass)");
  assert.equal(steps(shared)[1].mark, undefined);

  const watching = { ...learning, seen: LEARN, bar: { w: 76, h: 70 } };
  assert.equal(stage(watching), "watching");
  assert.equal(states(watching), "done done done done");
  assert.ok(steps(watching)[3].help.includes(dims(76, 70)));
  assert.equal(stage({ ...shared, others: 1 }), "watching", "another kind of detector alone also watches");
  assert.equal(stage({ ...watching, alert: true }), "alert");
  assert.equal(stage({ ...base, alert: true }), "alert", "an alert outlives the sharing for a moment");
  for (const name of ["idle", "mark", "learning", "watching", "alert"]) assert.ok(STAGES[name].text && STAGES[name].tone);
  for (const name of ["screen", "pin", "ruler", "eye", "check", "warn", "plus", "crown", "bell", "camera", "chat", "music", "monster", "spark", "trash", "mute", "user"]) assert.ok(ICON_NAMES.includes(name), `icon ${name}`);
});

await test("the game update's changes are told in one line, with the date of the data", () => {
  assert.equal(dataDate("1.1.0.0-20261217"), "17.12.2026");
  assert.equal(dataDate("1.1.0.0-20261217", "en-GB"), "17 December 2026", "in English the month is written out");
  assert.equal(dataDate("1.1.0.0-20260605", "en-GB"), "5 June 2026");
  assert.equal(dataDate("something else"), "");
  assert.equal(dataDate(undefined), "");
  const map = (n) => Array.from({ length: n }, (_, i) => ({ id: String(i), name: `M${i}`, street: "S" }));
  const changes = (newMaps, changedSpawns, newMobs) => ({ version: "1.1.0.0-20261217", changes: { from: "1.1.0.0-20261209", newMaps: map(newMaps), removedMaps: [], renamedMaps: [], changedSpawns: map(changedSpawns), newMobs: map(newMobs) } });
  assert.equal(newsLine(changes(1, 8, 0)), "מפה חדשה אחת, שינוי מפלצות ב-8 מפות");
  assert.equal(newsLine(changes(3, 1, 2)), "3 מפות חדשות, שינוי מפלצות במפה אחת, 2 מפלצות חדשות");
  assert.equal(newsLine(changes(0, 0, 0)), "");
  assert.equal(newsLine({ version: "x" }), "", "a first data file has nothing to compare with");
  assert.equal(newsLine(null), "");
  assert.equal(typeof newsLine(atlas), "string");
});

await test("the site's own data file is used when it is current, the game dump when the dump is newer", async () => {
  const box = (w, h) => ({ _canvas: true, lt: { _x: -w / 2, _y: -h }, rb: { _x: w / 2, _y: 0 } });
  const snapshot = (version) => ({
    format: 1, version,
    mobs: {
      "0000010": { name: "Snail", level: 1, w: 36, h: 26, art: 100100 },
      "0000030": { name: "Mano", level: 20, boss: true, w: 200, h: 180, art: 2220000 },
      "0000050": { name: "Brand New", level: 9, w: 40, h: 40 },
    },
    maps: [
      { id: "010000007", name: "Test Map", street: "Street", mark: "Henesys", mobs: { "0000010": 2, "0000030": 1 } },
      { id: "010000008", name: "Quiet Map", street: "Street" },
    ],
  });
  const dumpFiles = {
    "String/Map.img.json": { Victoria: { "010000007": { streetName: "Street", mapName: "Test Map Renamed" }, "010000099": { streetName: "New Street", mapName: "A Map Added By The Update" } } },
    "String/Mob.img.json": { 10: { name: "Snail" }, 30: { name: "Mano" }, 60: { name: "Newcomer" } },
    "Map/Map/Map0/010000007.img.json": { info: { mapMark: "Perion" }, life: { 0: { type: "m", id: "0000010" }, 1: { type: "m", id: "0000060" } } },
    "Map/Map/Map0/010000099.img.json": { info: { mapMark: "None" }, life: { 0: { type: "m", id: "0000030" } } },
    "Mob/0000010.img.json": { info: { level: "1" }, stand: { 0: box(36, 26) } },
    "Mob/0000030.img.json": { info: { level: "20", boss: 1 }, stand: { 0: box(200, 180) } },
    "Mob/0000060.img.json": { info: { level: "12" }, stand: { 0: box(50, 44) } },
  };
  const site = (snapVersion, dumpVersion, { listFails = false, atlasFails = false, body = null } = {}) => {
    const calls = [];
    const data = new MapData({
      raw: "r", versions: "v/", atlas: "atlas.json",
      fetchJson: async (url) => {
        calls.push(url);
        if (url === "atlas.json") { if (atlasFails) throw new Error("404"); return body ?? snapshot(snapVersion); }
        if (url === "v/") { if (listFails) throw new Error("403 rate limit"); return [{ type: "dir", name: "1.1.0.0-20261209" }, { type: "dir", name: dumpVersion }]; }
        const key = url.replace(`r/${dumpVersion}/`, "");
        if (!(key in dumpFiles)) throw new Error("404 " + url);
        return dumpFiles[key];
      },
    });
    return { data, calls };
  };

  // The data file was built from the newest dump: nothing else is asked for.
  const now = site("1.1.0.0-20261217", "1.1.0.0-20261217");
  assert.deepEqual((await now.data.maps()).map((m) => [m.id, m.name, m.street, m.mark]), [["010000007", "Test Map", "Street", "Henesys"], ["010000008", "Quiet Map", "Street", undefined]]);
  const info = await now.data.load("010000007");
  assert.deepEqual(info.mobs.map((m) => [m.id, m.name, m.count, m.w, m.h, m.level, m.boss, m.art]),
    [["0000030", "Mano", 1, 200, 180, 20, true, 2220000], ["0000010", "Snail", 2, 36, 26, 1, false, 100100]]);
  assert.deepEqual([info.name, info.street, info.mark, info.version], ["Test Map", "Street", "Henesys", "1.1.0.0-20261217"]);
  assert.deepEqual(info.ref, { w: 36, h: 26, name: "Snail" }, "the boss is not the bar here either");
  const quiet = await now.data.load("010000008");
  assert.deepEqual([quiet.mobs, quiet.ref, quiet.mark], [[], null, null]);
  assert.deepEqual([...new Set(now.calls)].sort(), ["atlas.json", "v/"], "no request for the dump's own files");
  assert.equal(now.calls.length, 2, "and each of the two is asked once");

  // The game was updated and the data file has not caught up: the dump is read, as before.
  const ahead = site("1.1.0.0-20261217", "1.1.0.0-20270105");
  assert.deepEqual((await ahead.data.maps()).map((m) => m.name), ["Test Map Renamed", "A Map Added By The Update"]);
  const live = await ahead.data.load("010000007");
  assert.deepEqual(live.mobs.map((m) => [m.name, m.count, m.w, m.h, m.art]), [["Newcomer", 1, 50, 44, undefined], ["Snail", 1, 36, 26, 100100]], "pictures are matched by name; a new monster has none yet");
  assert.deepEqual([live.name, live.mark, live.version], ["Test Map Renamed", "Perion", "1.1.0.0-20270105"], "the town comes from the map's own file");
  const added = await ahead.data.load("010000099");
  assert.deepEqual([added.name, added.mark, added.mobs.map((m) => [m.name, m.boss, m.art])], ["A Map Added By The Update", null, [["Mano", true, 2220000]]], "a map the data file has never seen still loads");

  // The list of dumps cannot be read (GitHub's limit, say): the data file is trusted.
  const blind = site("1.1.0.0-20261217", "1.1.0.0-20270105", { listFails: true });
  assert.equal(await blind.data.version(), "1.1.0.0-20261217");
  assert.equal((await blind.data.load("010000007")).mobs.length, 2);

  // No data file, or one in a form this code does not know: everything works from the dump.
  for (const broken of [{ atlasFails: true }, { body: { format: 2, maps: [], mobs: {} } }, { body: "<html>" }]) {
    const none = site("1.1.0.0-20261217", "1.1.0.0-20261217", broken);
    assert.equal(await none.data.snapshot(), null);
    assert.deepEqual((await none.data.maps()).map((m) => m.name), ["Test Map Renamed", "A Map Added By The Update"]);
    const plain = await none.data.load("010000007");
    assert.deepEqual([plain.mobs.map((m) => m.name), plain.mark], [["Newcomer", "Snail"], "Perion"]);
  }
  const offline = new MapData({ versions: "v/", atlas: "atlas.json", fetchJson: async () => { throw new Error("offline"); } });
  assert.equal(await offline.version(), "1.1.0.0-20261217", "with nothing reachable, a known dump is named");
});

await test("the repository's data file answers for a real boss map", async () => {
  const data = new MapData({
    versions: "v/", atlas: "atlas.json",
    fetchJson: async (url) => {
      if (url === "atlas.json") return atlas;
      if (url === "v/") return [{ type: "dir", name: atlas.version }];
      throw new Error("unexpected " + url);
    },
  });
  const maps = await data.maps();
  const hit = matchMap(["Dungeon", "The Grave of Mushmom"], maps);
  assert.equal(hit?.map.name, "The Grave of Mushmom");
  const info = await data.load(hit.map.id);
  const boss = info.mobs.find((m) => m.boss);
  assert.equal(boss?.name, "Zombie Mushmom");
  assert.ok(Number.isInteger(boss.art), "with a picture");
  assert.ok(townOf(info.mark), "and a town emblem");
  assert.equal(compare(boss, info.ref, TYPES.outlier.defaults.percent).counted, true, "by the data, its size is over the default limit");
  assert.ok(info.mobs.every((m) => m.w && m.h), "every monster on it has a size");
});

// ---------- Languages, and the pages made for people and for search engines ----------

const blanks = (text) => (text.match(/\{\w+\}/g) ?? []).sort().join(" ");
const scripts = (await readdir(new URL("../src/", import.meta.url))).filter((name) => name.endsWith(".js") && name !== "i18n.js");
const scriptTexts = new Map(); // text -> where it is written
for (const name of scripts) {
  for (const { text, line } of texts(await readFile(new URL(`../src/${name}`, import.meta.url), "utf8"))) scriptTexts.set(text, `${name}:${line}`);
}
const appSource = await readFile(new URL("../pages/app.html", import.meta.url), "utf8");

await test("the translator leaves Hebrew as written and puts values where the other language wants them", () => {
  const hebrew = translator(null);
  assert.equal(hebrew("עצור"), "עצור");
  assert.equal(hebrew`שלב ${2} מתוך ${4}`, "שלב 2 מתוך 4");
  const en = translator(english);
  assert.equal(en("עצור"), "Stop");
  assert.equal(en`שלב ${2} מתוך ${4}`, "Step 2 of 4");
  assert.equal(en("טקסט שאין לו תרגום"), "טקסט שאין לו תרגום", "a text with no translation is shown as written, never an empty space");
  const turned = translator({ "{0} מתוך {1}": "of {1}: {0}" });
  assert.equal(turned`${3} מתוך ${9}`, "of 9: 3", "a sentence may put its values in another order");
  assert.deepEqual(Object.keys(LANGUAGES), SITE.languages);
  assert.equal(LANGUAGES.he.dir, "rtl");
  assert.equal(LANGUAGES.en.dir, "ltr");
});

await test("every text the page shows has its English, with the same blanks, and nothing in the table is left over", () => {
  assert.ok(scriptTexts.size > 200, "the scripts' texts are found");
  for (const [text, where] of scriptTexts) {
    assert.ok(text in english, `no English for ${JSON.stringify(text)} (${where})`);
    assert.equal(blanks(english[text]), blanks(text), `the blanks of ${JSON.stringify(text)} (${where})`);
  }
  const fromPage = pageTexts(appSource);
  assert.ok(fromPage.length > 60, "the page's texts are found");
  for (const text of fromPage) assert.ok(text in english, `no English for ${JSON.stringify(text)} (pages/app.html)`);
  const used = new Set([...scriptTexts.keys(), ...fromPage]);
  for (const text of Object.keys(english)) {
    assert.ok(used.has(text), `src/lang/en.js still has ${JSON.stringify(text)}, which nothing shows`);
    assert.ok(!HEBREW.test(english[text]), `Hebrew in the English for ${JSON.stringify(text)}`);
  }
});

const made = await build();
const htmlPages = [...made].filter(([name]) => name.endsWith(".html") && name !== "404.html");
const attribute = (tag, name) => new RegExp(`\\s${name}="([^"]*)"`).exec(tag)?.[1];
const tags = (html, name) => html.match(new RegExp(`<${name}\\b[^>]*>`, "g")) ?? [];
const canonical = (html) => attribute(tags(html, "link").find((tag) => tag.includes('rel="canonical"')), "href");

await test("the pages people open are up to date with their sources", async () => {
  assert.deepEqual(await stale(made), [], "run: node tools/build-pages.mjs");
  assert.equal(htmlPages.length, SITE.languages.length * (1 + Object.keys(PAGES).length));
});

await test("an English page has no Hebrew, apart from the way to the Hebrew page", () => {
  for (const [name, html] of htmlPages.filter(([name]) => name.startsWith("en/"))) {
    const rest = html
      .replace(/<script type="application\/ld\+json">[\s\S]*?<\/script>/g, "")
      .replace(/<(\w+)\b[^>]*\slang="he"[^>]*>[\s\S]*?<\/\1>/g, "");
    const found = /[^\n]{0,40}[\u0590-\u05FF][^\n]{0,40}/.exec(rest);
    assert.equal(found, null, `${name}: ${found?.[0]}`);
  }
});

await test("each page says what it is, where it lives and where its other language is", () => {
  const seen = { title: new Set(), description: new Set(), address: new Set() };
  for (const [name, html] of htmlPages) {
    const lang = name.startsWith("en/") ? "en" : "he";
    assert.ok(html.includes(`<html lang="${lang}" dir="${LANGUAGES[lang].dir}"`), `${name}: its language and direction`);
    const title = /<title>([^<]+)<\/title>/.exec(html)[1];
    const description = attribute(tags(html, "meta").find((tag) => tag.includes('name="description"')), "content");
    assert.ok(title.length >= 15 && title.length <= 60, `${name}: a title of ${title.length} characters`);
    assert.ok(description.length >= 70 && description.length <= 160, `${name}: a description of ${description.length} characters`);
    for (const [kind, value] of [["title", title], ["description", description], ["address", canonical(html)]]) {
      assert.ok(!seen[kind].has(value), `${name}: its ${kind} is also another page's`);
      seen[kind].add(value);
    }
    assert.ok(canonical(html).startsWith(`${SITE.origin}${SITE.base}`), `${name}: a whole address`);
    assert.equal(tags(html, "h1").length, 1, `${name}: one main heading`);
    assert.ok(/<body>\s*<a class="skip" href="#main">/.test(html) && html.includes('<main id="main"'), `${name}: a way past the header`);
    assert.equal(/<meta name="robots" content="([^"]*)"/.exec(html)[1].includes("noindex"), SITE.preview > 0, `${name}: only a preview is kept out of search engines`);
    assert.equal(html.match(/<meta name="robots"/g).length, 1, `${name}: one robots tag, not the source file's own as well`);
    for (const kind of ["og:title", "og:description", "og:image", "og:url", "og:locale"]) assert.ok(html.includes(`property="${kind}"`), `${name}: ${kind}`);

    // The other language's page points back here: without that, search engines ignore both pointers.
    const alternates = Object.fromEntries(tags(html, "link").filter((tag) => tag.includes('rel="alternate"')).map((tag) => [attribute(tag, "hreflang"), attribute(tag, "href")]));
    assert.deepEqual(Object.keys(alternates).sort(), [...SITE.languages, "x-default"].sort(), `${name}: every language is pointed at`);
    assert.equal(alternates[lang], canonical(html), `${name}: points at itself`);
    assert.equal(alternates["x-default"], alternates[SITE.fallback]);
    for (const other of SITE.languages.filter((one) => one !== lang)) {
      const twin = made.get(lang === SITE.home ? `${other}/${name}` : name.replace(`${lang}/`, other === SITE.home ? "" : `${other}/`));
      assert.equal(canonical(twin), alternates[other], `${name}: its ${other} page lives where it says`);
    }
  }
});

await test("what search engines are told matches what a reader sees", () => {
  for (const [name, html] of htmlPages) {
    const lang = name.startsWith("en/") ? "en" : "he";
    const graph = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)[1])["@graph"];
    const kinds = graph.map((one) => one["@type"]);
    assert.ok(kinds.includes("WebSite") && kinds.includes("WebPage") && kinds.includes("Person"), name);
    assert.equal(graph.find((one) => one["@type"] === "WebPage").url, canonical(html));
    if (!name.endsWith("index.html")) {
      assert.ok(kinds.includes("BreadcrumbList"), `${name}: its place in the site`);
      continue;
    }
    const app = graph.find((one) => one["@type"] === "WebApplication");
    assert.equal(app.offers.price, "0");
    assert.equal(app.inLanguage, lang);
    assert.ok(!("aggregateRating" in app) && !("review" in app), "no ratings are claimed: there are none");
    const visible = html.replace(/<script[\s\S]*?<\/script>/g, "").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
    const asked = graph.find((one) => one["@type"] === "FAQPage").mainEntity;
    assert.equal(asked.length, HOME[lang].faq.length);
    for (const { name: question, acceptedAnswer } of asked) {
      assert.ok(visible.includes(question), `${name}: the question is on the page: ${question}`);
      assert.ok(visible.includes(acceptedAnswer.text), `${name}: and so is its answer: ${question}`);
      assert.ok(!/\{\w+\}/.test(acceptedAnswer.text), "every blank of the answer is filled");
    }
    assert.ok(visible.includes(HOME[lang].about.lead.slice(0, 60)), `${name}: opens its words by saying what the tool is`);
    for (const boss of bossMaps(atlas)) assert.ok(html.includes(`>${boss.boss.name}</th>`), `${name}: ${boss.boss.name} is in the boss table`);
  }
  const listed = [...made.get("sitemap.xml").matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  assert.deepEqual(listed.sort(), htmlPages.map(([, html]) => canonical(html)).sort(), "the sitemap lists every page once");
  for (const lang of SITE.languages) {
    const manifest = JSON.parse(made.get(`${lang === SITE.home ? "" : `${lang}/`}site.webmanifest`));
    assert.equal(manifest.lang, lang);
    assert.ok(manifest.icons.some((icon) => icon.sizes === "512x512"));
  }
  assert.ok(made.get("llms.txt").startsWith(`# ${SITE.name}\n`));
});

await test("what the page shows before its script starts is what the script then draws, so nothing jumps", async () => {
  // The guide: written in pages/app.html as it stands before anything is shared.
  const idle = steps({ sharing: false, demo: false, picking: false, map: null, outliers: 0, others: 0, seen: 0, need: LEARN });
  const guide = /<ol id="guide"[^>]*>([\s\S]*?)<\/ol>/.exec(appSource)[1];
  const written = [...guide.matchAll(/<li class="step (\w+)" data-step="(\w+)"[^>]*>[\s\S]*?<b>([^<]*)<\/b><span>([^<]*)<\/span>/g)].map(([, state, key, title, help]) => ({ key, state, title, help }));
  assert.deepEqual(written, idle.map(({ key, state, title, help }) => ({ key, state, title, help })));
  assert.equal(guide.match(/<button\b/g).length, idle.filter((step) => step.action).length, "a button for each step that has one");

  // The map card before a map is known, and the main button of the detectors.
  const mapcard = await readFile(new URL("../src/mapcard.js", import.meta.url), "utf8");
  const head = /<div id="mapHead">[\s\S]*?<b>([^<]*)<\/b><span>([^<]*)<\/span>/.exec(appSource);
  for (const text of [head[1], head[2]]) assert.ok(mapcard.includes(`t(${JSON.stringify(text)})`), `mapcard.js draws ${JSON.stringify(text)} too`);
  assert.ok(appSource.includes(`>${TYPES.outlier.label}</button></div>`), "the main button of the detectors");

  // Icons are drawn into the built pages, each once, and the same as the script's.
  for (const name of ["index.html", "en/index.html"]) {
    const html = made.get(name);
    const marked = tags(html, "button").concat(tags(html, "h2"), tags(html, "span")).filter((tag) => tag.includes("data-icon="));
    assert.ok(marked.length > 25, `${name}: the marked elements are found`);
    for (const tag of marked) {
      const icon = iconMarkup(attribute(tag, "data-icon"), Number(attribute(tag, "data-icon-size")) || 18);
      assert.ok(html.includes(tag + icon), `${name}: ${tag.slice(0, 60)} comes with its icon`);
    }
  }
});

await test("every control of the page has a name a screen reader can say", () => {
  // The page's source, tag by tag: a field needs a label around it or a name of its own, a button needs words or a name.
  let label = 0;
  let button = null; // { tag, words } while inside one
  const unnamed = [];
  for (const piece of pieces(appSource)) {
    if (piece.kind === "text") { if (button && piece.text.trim()) button.words = true; continue; }
    if (piece.kind !== "tag") continue;
    const tag = piece.text;
    if (/^<label\b/.test(tag)) label += 1;
    else if (/^<\/label>/.test(tag)) label -= 1;
    else if (/^<(input|select)\b/.test(tag) && !label && !/\saria-label="[^"]+"/.test(tag)) unnamed.push(tag);
    else if (/^<button\b/.test(tag)) button = { tag, words: /\saria-label="[^"]+"/.test(tag) };
    else if (/^<\/button>/.test(tag)) { if (!button.words) unnamed.push(button.tag); button = null; }
    else if (/^<img\b/.test(tag) && !/\salt="/.test(tag)) unnamed.push(tag);
    else if (/^<canvas\b/.test(tag) && !/\saria-label="[^"]+"/.test(tag)) unnamed.push(tag);
  }
  assert.deepEqual(unnamed, []);
  assert.ok(!/\stabindex="[1-9]/.test(appSource), "the keyboard follows the order of the page");
  assert.ok(!/<input[^>]*type="file"[^>]*\shidden/.test(appSource), "choosing a file can be reached with the keyboard");
});

await test("the parts that read the screen are the same code as in the live version", async () => {
  // The redesign and the second language change how the page looks and what it
  // says, not how it detects: with the translator's wrapping taken off, these
  // files are the live ones. When this folder replaces the live one, this test goes away.
  for (const name of ["demo", "detectors", "engine", "mapwatch", "notify", "shots", "song", "vision"]) {
    const [next, live] = await Promise.all([
      readFile(new URL(`../src/${name}.js`, import.meta.url), "utf8"),
      readFile(new URL(`../../src/${name}.js`, import.meta.url), "utf8"),
    ]);
    assert.equal(unwrapped(next), live, `${name}.js`);
  }
});

console.log(`\n${passed} tests passed`);
