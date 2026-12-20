// Run: node test/logic.test.mjs
import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import { changeRatio, colorBox, colorRatio, dilate, findBlobs, findMatches, findSprite, flipImage, makeSprite, resizeImage, shrink, toGray } from "../src/vision.js";
import { Roster, asName, textLines } from "../src/players.js";
import { ChannelWatch, channelGrid, makeLabels } from "../src/channel.js";
import { FIGURES } from "../src/scene.js";
import { TYPES, Tracker, gameScale, newDetector, withoutKin } from "../src/detectors.js";
import { FightReader, Hits, MpWatch, layout, makeDigit, readGauge, readNumbers } from "../src/damage.js";
import { BossLog, Fight, Visits, Watch, clock } from "../src/fight.js";
import { cut } from "../src/engine.js";
import { youtubeId } from "../src/song.js";
import { ShotPlan, shotName } from "../src/shots.js";
import { DEFAULTS as NOTIFY, FORMER_TEXTS, Notifier, discordBody, fill, validWebhook } from "../src/notify.js";
import { Looks, framePlan, spritesOf } from "../src/looks.js";
import { MapData, indexMaps, matchMap, reference, similarity, spriteSize, worldOf } from "../src/mapinfo.js";
import { ELSEWHERE, TOWNS, townOf } from "../src/towns.js";
import { bossMaps, cast, compare, dims, limit, lineup, reach } from "../src/mapcard.js";
import { LEARN, STAGES, reason, stage, statusText, steps } from "../src/guide.js";
import { dataDate, newsLine } from "../src/view.js";
import { artUrl } from "../src/art.js";
import { ICON_NAMES, iconMarkup } from "../src/icons.js";
import { LANGUAGES, translator } from "../src/i18n.js";
import english from "../src/lang/en.js";
import { HOME, PAGES, SITE } from "../pages/content.mjs";
import { build, pageTexts, stale } from "../tools/build-pages.mjs";
import { HEBREW, pieces, texts } from "../tools/scan.mjs";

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

// The size rule: off unless the user asks for it (det.bySize), because size alone cannot tell a boss from a crowd.
await test("by size: a giant among small monsters is counted once per arrival", () => {
  const det = { ...newDetector("outlier"), bySize: true };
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

await test("by size, the default is 20%: bigger by a quarter counts, by a tenth does not", () => {
  const det = { ...newDetector("outlier"), bySize: true };
  assert.equal(det.percent, 20);
  assert.equal(sizeRun(newDetector("outlier"), null, { w: 26, h: 26 }).count, 0, "with the size rule off, as it is unless asked for, size alone counts nothing");
  assert.equal(sizeRun(det, null, { w: 26, h: 26 }).count, 1, "30% bigger than 20 pixels");
  assert.equal(sizeRun(det, null, { w: 22, h: 22 }).count, 0, "10% bigger");
  assert.equal(sizeRun(det, null, { w: 44, h: 20 }).count, 0, "two regular ones side by side: wide, not tall");
  assert.equal(sizeRun({ ...det, percent: 50 }, null, { w: 26, h: 26 }).count, 0, "a higher percent is stricter");
});

await test("by size, the map's monster sizes set the bar when they are bigger than what is seen", () => {
  const det = { ...newDetector("outlier"), bySize: true };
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

await test("a map's boss is alerted on unless the user unticks it; then it is a regular monster", () => {
  assert.deepEqual(worldOf(GRAVE), {
    ref: { w: 63, h: 58 }, refName: "Zombie Mushroom", mapId: "010005078",
    mobs: [{ id: "0000021", name: "Zombie Mushroom", w: 63, h: 58 }, { id: "0000034", name: "Jr. Boogie 2", w: 45, h: 34 }],
    bosses: [{ id: "0700002", name: "Zombie Mushmom", w: 119, h: 99 }], muted: [] });
  const unticked = worldOf(GRAVE, new Set(["0700002"]));
  assert.deepEqual([unticked.ref, unticked.bosses, unticked.mobs.length, unticked.muted], [{ w: 119, h: 99 }, [], 3, ["Zombie Mushmom"]], "no boss to alert on, and it is the bar for size");
  const alone = worldOf({ id: "x", mobs: [GRAVE.mobs[0]] });
  assert.deepEqual([alone.ref, alone.bosses.map((b) => b.name), alone.mobs], [{ w: 119, h: 99 }, ["Zombie Mushmom"], []], "alone on its map, the boss is still looked for by its picture; by size it is the bar itself");
  assert.equal(worldOf({ id: "y", mobs: [{ id: "1", name: "?", boss: false, w: 0, h: 0, count: 1 }] }), null, "no sizes, nothing to tell");
});

await test("by size, a boss is counted by its own size, though pairs of regular monsters have raised what is usual on screen", () => {
  /**
   * 640x480, the game at its own size. Regular monsters (63x58) walk on three
   * rows; two of them walk side by side, as they keep doing in the game, and
   * that pair is a quarter of everything seen. The boss (119x99) walks alone.
   */
  const run = (world, { boss = [60, 110], hop = null, bySize = true } = {}, frames = 110) => {
    const det = { ...newDetector("outlier"), bySize }, mem = {}, tracker = new Tracker(TYPES.outlier.stableFrames);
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
      if (i === boss[0] - 1 && out.ref) barBefore = { w: out.ref.w * 1.2, h: out.ref.h * 1.2, scale: out.gameScale, info: out.info };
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

  // And without the size rule, which is how the watch comes: a plain block of the boss's size is nobody.
  const plain = run(worldOf(GRAVE), { bySize: false });
  assert.deepEqual([plain.count, plain.out.watch, plain.out.why], [0, "none", "picture"], "no picture to go by, no alert");
  assert.match(plain.out.info, /אין תמונה של .*Zombie Mushmom.*, ולכן אין עליו התראה/);
});

// ---------- The boss watch: a monster is told by its own picture ----------

/** A see-through RGBA picture. */
const clear = (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) });
function disc(img, cx, cy, r, colour) {
  for (let y = cy - r; y <= cy + r; y++) for (let x = cx - r; x <= cx + r; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) rect(img, x, y, 1, 1, colour);
}
/** A drawn monster, 30k by 25k pixels: a round cap, a body, two eyes and a patch on one side; see-through around it. */
function monster(k, cap, body) {
  const img = clear(30 * k, 25 * k);
  disc(img, 15 * k, 12 * k, 12 * k, cap);
  rect(img, 6 * k, 13 * k, 18 * k, 11 * k, body);
  rect(img, 10 * k, 16 * k, 2 * k, 3 * k, [20, 20, 30]);
  rect(img, 18 * k, 16 * k, 2 * k, 3 * k, [20, 20, 30]);
  rect(img, 19 * k, 3 * k, 5 * k, 7 * k, [230, 190, 40]);
  return img;
}
/** Draws a picture into a frame: its solid pixels, as far as they fall inside. */
function paste(frame, img, x, y) {
  for (let yy = 0; yy < img.height; yy++) for (let xx = 0; xx < img.width; xx++) {
    const p = (yy * img.width + xx) * 4;
    if (img.data[p + 3] < 250 || x + xx < 0 || y + yy < 0 || x + xx >= frame.width || y + yy >= frame.height) continue;
    frame.data.set(img.data.subarray(p, p + 4), ((y + yy) * frame.width + x + xx) * 4);
  }
}
/** A busy still background: blocks of many colours. */
function cave(w, h) {
  const img = image(w, h, [24, 26, 18]);
  for (let i = 0; i < 60; i++) {
    const x = (i * 97) % w, y = (i * 53) % h;
    rect(img, x, y, Math.min(w - x, 18 + (i % 5) * 9), Math.min(h - y, 40 + (i % 7) * 12), [40 + (i * 13) % 90, 50 + (i * 7) % 80, 20 + (i * 3) % 30]);
  }
  return img;
}
const BOSS = monster(4, [120, 110, 100], [235, 235, 230]); // 120x100
const SMALL = monster(2, [120, 110, 100], [235, 235, 230]); // the same look at half the size, as a boss and its small kin often are
const OTHER = monster(2, [200, 90, 40], [250, 230, 200]); // another regular monster
const BIG_KIN = monster(2, [120, 110, 100], [235, 235, 230]); // like the boss, but with a dark belt and no patch, so the two can be told apart at one size
rect(BIG_KIN, 14, 40, 32, 5, [60, 30, 30]);
rect(BIG_KIN, 38, 6, 10, 14, [120, 110, 100]);

await test("a monster's picture is found where it stands, turned round or partly hidden, and nothing else is taken for it", () => {
  const sprite = makeSprite(BOSS);
  assert.deepEqual([sprite.w, sprite.h], [120, 100]);
  assert.ok(sprite.safe.n >= 24 && sprite.thin.n >= 200 && sprite.fine.n > sprite.thin.n * 2, "three sets of points, from few to all");
  assert.equal(makeSprite(clear(40, 40)), null, "a see-through picture has nothing to go by");
  assert.equal(makeSprite(image(8, 8, [200, 200, 200])), null, "nor has a tiny one");

  const scene = cave(640, 360);
  paste(scene, BOSS, 301, 143);
  const [hit, ...more] = findSprite(scene, sprite);
  assert.deepEqual([hit.x, hit.y, hit.w, hit.h, more.length], [301, 143, 120, 100, 0], "at the exact place, once");
  assert.ok(hit.share > 0.99 && hit.score > 0.99 && hit.off < 1);
  assert.deepEqual(findSprite(cave(640, 360), sprite), [], "an empty cave has no boss in it");
  assert.deepEqual(findSprite(scene, sprite, { area: { x0: 0, y0: 0, x1: 200, y1: 360 } }), [], "only where it is asked to look");
  assert.equal(findSprite(scene, sprite, { area: { x0: 290, y0: 130, x1: 310, y1: 150 } }).length, 1);

  // Monsters face both ways: every picture is kept as it is and mirrored, and a frame that repeats is kept once.
  const both = spritesOf([{ pose: "stand0", image: BOSS }, { pose: "stand1", image: BOSS }]);
  assert.deepEqual(both.map((s) => [s.pose, s.flip]), [["stand0", false], ["stand0", true]]);
  assert.deepEqual(Array.from(flipImage(flipImage(BOSS)).data), Array.from(BOSS.data));
  const turned = cave(640, 360);
  paste(turned, flipImage(BOSS), 200, 100);
  const shares = both.map((s) => findSprite(turned, s)[0]?.share ?? 0);
  assert.ok(shares[1] > 0.97 && shares[1] > shares[0] + 0.05, `turned round, the mirrored picture is the one that fits: ${shares}`);

  // Something in front of it (a damage number, another character) hides a part: still found, with less of it.
  const hidden = cave(640, 360);
  paste(hidden, BOSS, 301, 143);
  rect(hidden, 351, 143, 26, 100, [255, 140, 30]);
  const part = findSprite(hidden, sprite)[0];
  assert.ok(Math.abs(part?.x - 301) <= 1 && Math.abs(part?.y - 143) <= 1, `at its place, give or take a pixel: ${part?.x}, ${part?.y}`);
  assert.ok(part.share > 0.65 && part.share < 0.9, `about a quarter is hidden: ${part.share}`);
  rect(hidden, 321, 143, 80, 100, [255, 140, 30]);
  assert.deepEqual(findSprite(hidden, sprite), [], "with most of it hidden it is not claimed");

  // Size is not likeness: a pile of the small ones is as big as the boss, and a wall may have its colour.
  const pile = cave(640, 360);
  for (const [x, y] of [[200, 250], [245, 252], [215, 215], [262, 222]]) paste(pile, SMALL, x, y);
  assert.deepEqual(findSprite(pile, sprite), [], "four small ones together are not a boss");
  const wall = cave(640, 360);
  rect(wall, 250, 120, 160, 130, [235, 235, 230]);
  assert.deepEqual(findSprite(wall, sprite), [], "one colour is never the whole picture");
});

await test("a monster's frames are chosen from what the picture service has, and loaded once", async () => {
  assert.deepEqual(framePlan({ stand: 1, move: 6, jump: 1, hit1: 1, attack1: 14, die1: 9 }),
    [["stand", 0], ["move", 0], ["move", 1], ["move", 2], ["move", 3], ["move", 4], ["move", 5], ["jump", 0], ["hit1", 0],
      ["attack1", 0], ["attack1", 3], ["attack1", 7], ["attack1", 10], ["attack1", 13]], "the poses of a living monster; a long animation is thinned out evenly");
  assert.deepEqual(framePlan({ stand: 3, move: 4 }, 4), [["stand", 0], ["stand", 1], ["stand", 2], ["move", 0]], "no more than asked for");
  assert.deepEqual(framePlan(null), []);

  const asked = [];
  const times = (end) => asked.filter((url) => url.endsWith(end)).length;
  const looks = new Looks({
    fetchJson: async (url) => { asked.push(url); if (url.endsWith("/404")) throw new Error("404"); return { framebooks: { stand: 2, move: 1 } }; },
    image: async (url) => {
      asked.push(url);
      if (url.endsWith("/6300005/render/move/0") && times("/6300005/render/move/0") === 1) throw new Error("no picture"); // the service hiccups once
      if (url.endsWith("/2230101/render/move/0")) throw new Error("no picture"); // this one never arrives
      return url.endsWith("/stand/0") ? BOSS : url.endsWith("/move/0") ? OTHER : SMALL;
    },
    read: (img) => img,
  });
  const look = await looks.load(6300005);
  assert.equal(look.state, "ready");
  assert.deepEqual(look.sprites.map((s) => [s.pose, s.flip, s.w]),
    [["stand0", false, 120], ["stand0", true, 120], ["stand1", false, 60], ["stand1", true, 60], ["move0", false, 60], ["move0", true, 60]], "a frame that did not arrive is asked for once more");
  assert.equal(look.missing, undefined);
  assert.equal(times("/6300005/render/move/0"), 2);
  const before = asked.length;
  assert.equal(await looks.load(6300005), look, "the second time from memory");
  assert.equal(asked.length, before);
  const thin = await looks.load(2230101);
  assert.equal(thin.state, "ready");
  assert.equal(thin.missing, 1, "a frame that never arrives is left out, and the answer says so");
  assert.deepEqual(thin.sprites.map((s) => s.pose), ["stand0", "stand0", "stand1", "stand1"]);
  assert.equal(times("/2230101/render/move/0"), 2, "tried twice, not more");
  await looks.load(2230101);
  assert.equal(times("/2230101/render/move/0"), 4, "an answer with frames missing is not kept: the next call asks again");
  assert.deepEqual(await looks.load(404), { state: "failed", sprites: [] });
  const again = asked.length;
  await looks.load(404);
  assert.ok(asked.length > again, "what failed is asked for again the next time");
  assert.deepEqual(await looks.load(undefined), { state: "none", sprites: [] }, "a monster without art has no picture");
  assert.ok(asked.every((url) => url.startsWith("https://maplestory.io/api/GMS/83/mob/")), "nobody but the picture service is asked");
});

/** The boss watch on drawn frames, 640x360 over a still cave. run(frames, draw) makes that many checks, 200 ms apart, each drawn by draw(frame, i). */
function watchRun(world, det = newDetector("outlier")) {
  const back = cave(640, 360), memory = {}, tracker = new Tracker(TYPES.outlier.stableFrames, TYPES.outlier.from);
  let now = 1000, counted = 0, out = null;
  return {
    run(frames, draw) {
      for (let i = 0; i < frames; i++) {
        const frame = { width: 640, height: 360, data: new Uint8ClampedArray(back.data) };
        draw(frame, i);
        out = TYPES.outlier.run(det, frame, memory, now, world);
        counted += tracker.push(TYPES.outlier.key(det, out.value))?.added ?? 0;
        now += 200;
      }
      return out;
    },
    get counted() { return counted; },
  };
}

await test("only a boss found by its own picture alerts; regular monsters are recognised and never do", () => {
  const looks = {
    b: { state: "ready", sprites: spritesOf([{ pose: "stand0", image: BOSS }]) },
    s: { state: "ready", sprites: spritesOf([{ pose: "stand0", image: SMALL }]) },
    o: { state: "ready", sprites: spritesOf([{ pose: "stand0", image: OTHER }]) },
  };
  const world = { ref: { w: 60, h: 50 }, refName: "Small", mapId: "m", mobs: [{ id: "s", name: "Small", w: 60, h: 50 }, { id: "o", name: "Other", w: 60, h: 50 }],
    bosses: [{ id: "b", name: "Boss", w: 120, h: 100 }], muted: [], looks, lookScale: 1 };
  assert.equal(newDetector("outlier").bySize, false, "size alone does not alert unless the user asks for it");
  const watch = watchRun(world);

  // Regular monsters walk about: recognised, each in its frame, never counted.
  let out = watch.run(60, (f, i) => {
    if (i < 2) return; // the first looks are of the empty map
    paste(f, SMALL, 40 + i * 3, 280); paste(f, OTHER, 560 - i * 4, 285); paste(f, SMALL, 440 + Math.round(40 * Math.sin(i / 3)), 290);
  });
  assert.deepEqual([out.value, watch.counted, out.boxes.length, out.watch, out.why, out.fits], [0, 0, 0, "picture", null, true]);
  assert.deepEqual(out.named.map((m) => [m.name, m.count]).sort(), [["Other", 1], ["Small", 2]], "recognised by name");
  // On a busy computer a check may leave one monster for the next: its frame is then one step (at most 14 pixels) behind.
  const places = [["Other", 560 - 59 * 4, 285], ["Small", 40 + 59 * 3, 280], ["Small", 440 + Math.round(40 * Math.sin(59 / 3)), 290]];
  assert.ok(places.every(([name, x, y]) => out.mobs.filter((m) => m.name === name && Math.abs(m.x - x) <= 14 && m.y === y).length === 1) && out.mobs.length === 3, "each framed at its place");
  assert.equal(out.marks.length, 0, "and nothing is left unexplained");
  assert.match(out.info, /מחפש לפי התמונה: .*Boss/);

  // A pile of them as big as a boss, with a bright number over it: still not a boss.
  out = watch.run(40, (f, i) => { paste(f, SMALL, 200 + (i % 3), 250); paste(f, SMALL, 245, 252); paste(f, SMALL, 215, 215 + (i % 2)); paste(f, OTHER, 255, 220); rect(f, 220, 190, 70, 30, [255, 140, 30]); });
  assert.deepEqual([out.value, watch.counted, out.boxes.length], [0, 0, 0], "a crowd as big as a boss is not a boss");

  // The boss walks in: verified on the second sighting, counted once.
  out = watch.run(12, (f, i) => { paste(f, SMALL, 60, 285); paste(f, BOSS, 380 - i * 6, 250); });
  assert.deepEqual([out.value, watch.counted], [1, 1]);
  assert.deepEqual(out.boxes.map((b) => [b.name, b.x, b.y, b.w, b.h]), [["Boss", 380 - 11 * 6, 250, 120, 100]], "framed at its place, with its name");
  assert.deepEqual(out.bosses, [{ id: "b", name: "Boss" }]);
  assert.match(out.info, /מאומת לפי התמונה/);
  out = watch.run(6, (f, i) => paste(f, flipImage(BOSS), 300 + i * 6, 250));
  assert.deepEqual([out.value, watch.counted], [1, 1], "turning round is not a second arrival");
  out = watch.run(60, (f, i) => paste(f, SMALL, 60 + i, 285));
  assert.deepEqual([out.value, out.bosses], [0, []], "gone for longer than the hold time");
  out = watch.run(8, (f, i) => paste(f, BOSS, 100 + i * 5, 250));
  assert.equal(watch.counted, 2, "every appearance is counted once");

  // A boss seen once only (a flash of something like it) is not counted: it takes two sightings in a row.
  const flash = watchRun(world);
  out = flash.run(10, (f, i) => { if (i === 4) paste(f, BOSS, 300, 200); });
  assert.deepEqual([out.value, flash.counted], [0, 0]);

  // No picture to go by: no alert, and the answer says why. With the size rule switched on, size counts.
  const blind = { ...world, looks: {} };
  const big = (f, i) => {
    rect(f, 40 + (i * 5) % 400, 290, 60, 50, [200, 200, 210]);
    rect(f, 560 - (i * 3) % 300, 292, 58, 48, [210, 190, 200]);
    if (i > 90) rect(f, 250 + (i - 90) * 2, 240, 125, 104, [190, 60, 60]);
  };
  const plain = watchRun(blind);
  out = plain.run(140, big);
  assert.deepEqual([plain.counted, out.watch, out.why, out.fits], [0, "none", "picture", null]);
  const sized = watchRun(blind, { ...newDetector("outlier"), bySize: true });
  out = sized.run(140, big);
  assert.deepEqual([sized.counted, out.watch], [1, "size"]);

  // Why there is nothing to go by, in one word, for the page to say it in full.
  const why = (w) => { const o = TYPES.outlier.run(newDetector("outlier"), cave(640, 360), {}, 1000, w); return [o.watch, o.why]; };
  assert.deepEqual([why(null), why({ ...world, bosses: [] }), why({ ...world, bosses: [], muted: ["Boss"] }), why({ ...blind, looksOff: true }), why({ ...blind, looks: { b: { state: "loading", sprites: [] } } })],
    [["none", "map"], ["none", "boss"], ["none", "off"], ["none", "art"], ["loading", "loading"]]);

  // The pictures do not fit the screen (the game is drawn at another size): said, after enough tries.
  const other = watchRun({ ...world, looks: { ...looks, s: { state: "ready", sprites: spritesOf([{ pose: "stand0", image: monster(3, [120, 110, 100], [235, 235, 230]) }]) }, o: undefined } });
  out = other.run(170, (f, i) => paste(f, SMALL, 40 + i * 3, 280));
  assert.equal(out.fits, false, "monster-sized things, and none of them is a monster by its picture");
  assert.match(out.info, /המשחק כנראה מוצג בגודל אחר/);
});

await test("a boss is found on a dark or tinted screen, half outside it, and behind the bar at the bottom", () => {
  const sprite = makeSprite(BOSS);
  const shown = (change) => {
    const frame = cave(640, 360);
    paste(frame, BOSS, 301, 143);
    for (let i = 0; i < frame.data.length; i++) if (i % 4 < 3) frame.data[i] = change(frame.data[i], i % 4);
    return frame;
  };
  for (const [name, change] of [["darker", (v) => v * 0.65], ["washed out", (v) => v * 0.75 + 45], ["night light", (v, c) => v * [1, 0.86, 0.68][c]]]) {
    const hit = findSprite(shown(change), sprite, { need: 0.55 })[0];
    assert.ok(Math.abs(hit?.x - 301) <= 1 && Math.abs(hit?.y - 143) <= 1, `${name}: ${JSON.stringify(hit)}`);
  }
  const wall = cave(640, 360);
  rect(wall, 250, 120, 160, 130, [150, 150, 148]);
  assert.deepEqual(findSprite(wall, sprite, { need: 0.45 }), [], "allowing for other colours does not make a wall a boss");

  for (const x of [-50, 640 - 70]) {
    const frame = cave(640, 360);
    paste(frame, BOSS, x, 143);
    assert.ok(Math.abs(findSprite(frame, sprite)[0]?.x - x) <= 1, `part of it is outside the screen, at ${x}`);
  }
  const behind = cave(640, 360);
  paste(behind, BOSS, 301, 220);
  rect(behind, 0, 297, 640, 63, [60, 64, 70]);
  assert.ok(Math.abs(findSprite(behind, sprite, { top: true })[0]?.y - 220) <= 1, "its feet are behind the bar");
});

await test("the size the game is drawn at is found out, and a regular monster drawn as big as a boss is no boss", () => {
  const look = (image, size) => ({ state: "ready", sprites: spritesOf([{ pose: "stand0", image: resizeImage(image, size) }]), images: [{ pose: "stand0", image }] });
  const prepared = (size) => ({ lookScale: size, looks: { s: look(BIG_KIN, size), b: look(BOSS, size) } });
  const known = { ref: { w: 60, h: 50 }, refName: "Small", mapId: "m", mobs: [{ id: "s", name: "Small", w: 60, h: 50 }], bosses: [{ id: "b", name: "Boss", w: 120, h: 100 }], muted: [] };
  const run = (size, draw, frames) => {
    const back = cave(640, 360), memory = {}, tracker = new Tracker(TYPES.outlier.stableFrames, TYPES.outlier.from), det = newDetector("outlier");
    let counted = 0, world = { ...known, ...prepared(1) };
    for (let i = 0; i < frames; i++) {
      const frame = { width: 640, height: 360, data: new Uint8ClampedArray(back.data) };
      draw(frame, i, size);
      const out = TYPES.outlier.run(det, frame, memory, 1000 + i * 200, world);
      if (out.wantScale) world = { ...known, ...prepared(out.wantScale) }; // as the page does
      counted += tracker.push(TYPES.outlier.key(det, out.value))?.added ?? 0;
    }
    return { counted, size: world.lookScale, settled: memory.pic.settled };
  };
  const kin = [1, 2].map((size) => resizeImage(BIG_KIN, size));
  const walk = (frame, i, size) => { if (i > 1) { paste(frame, kin[size - 1], 60 + i * 3, 340 - 50 * size); paste(frame, flipImage(kin[size - 1]), 520 - i * 3, 200 - 50 * size); } };
  const usual = run(1, walk, 60);
  assert.deepEqual([usual.counted, usual.size, usual.settled], [0, 1, true], "at its own size there is nothing to change");
  const big = run(2, walk, 110);
  assert.equal(big.counted, 0, "the small one, twice as big, is as big as the boss and much like it, but it is not the boss");
  assert.ok(Math.abs(big.size - 2) < 0.06, `the pictures are asked for at that size: ${big.size}`);
  const visit = run(1, (frame) => paste(frame, BOSS, 300, 200), 12);
  assert.equal(visit.counted, 1, "a boss that is there from the start is told from its kin at once");
});

await test("a boss that players stand on is found by glimpses of it; the same crowd without it, and scenery like it, are not", () => {
  const look = (image) => ({ state: "ready", sprites: spritesOf([{ pose: "stand0", image }]), images: [{ pose: "stand0", image }] });
  const world = { ref: { w: 60, h: 50 }, refName: "Small", mapId: "m", mobs: [{ id: "s", name: "Small", w: 60, h: 50 }], bosses: [{ id: "b", name: "Boss", w: 120, h: 100 }], muted: [], lookScale: 1,
    looks: { s: look(SMALL), b: look(BOSS) } };
  const walk = (f, i) => { paste(f, SMALL, 20 + (i * 3) % 120, 290); paste(f, flipImage(SMALL), 560 - (i * 3) % 60, 60); };
  // Three players, 34 wide and 62 high, who step about on it, and a number over them: at times a third of the boss shows, at times next to nothing.
  const crowd = (f, i, x) => {
    for (const [n, color] of [[0, [40, 60, 130]], [1, [130, 50, 60]], [2, [60, 110, 60]]]) rect(f, x + 8 + n * 36 + Math.round(13 * Math.sin(i / 2 + n * 2)), 250, 34, 62, color);
    rect(f, x + 30, 205 + (i % 4) * 3, 60, 16, [255, 150, 40]);
  };
  const at = (i) => 300 + Math.round(i * 0.7);
  const first = watchRun(world);
  first.run(40, (f, i) => { if (i > 1) walk(f, i); });
  const bare = cave(640, 360);
  paste(bare, BOSS, at(5), 212);
  crowd(bare, 5, at(5));
  assert.ok((findSprite(bare, world.looks.b.sprites[0], { need: 0.1 })[0]?.score ?? 0) < 0.55, "too little of it shows for one look to be enough");
  const out = first.run(60, (f, i) => { walk(f, i + 40); paste(f, BOSS, at(i), 212); crowd(f, i, at(i)); });
  assert.equal(first.counted, 1, "a few glimpses at one place are the boss");
  assert.equal(out.bosses[0]?.name, "Boss");

  // A regular monster that looks like a part of the boss is covered up before a glimpse counts; one that stands in front of the boss hides only itself.
  const frame = cave(640, 360), sprite = world.looks.b.sprites[0];
  paste(frame, SMALL, 330, 262);
  assert.ok(withoutKin(frame, { x: 300, y: 212, w: 120, h: 100, score: 0.4 }, sprite, world) < 0.2, "only a regular monster was there");
  paste(frame, BOSS, 300, 212);
  paste(frame, SMALL, 392, 270);
  assert.ok(withoutKin(frame, { x: 300, y: 212, w: 120, h: 100, score: 0.7 }, sprite, world) > 0.4, "the boss behind it is still there");

  const without = watchRun(world);
  without.run(160, (f, i) => { if (i < 2) return; walk(f, i); paste(f, SMALL, at(i) + 30, 262); crowd(f, i, at(i)); });
  assert.equal(without.counted, 0, "the same crowd around a regular monster");

  const scenery = watchRun(world);
  scenery.run(120, (f, i) => { if (i < 2) return; walk(f, i); if (i > 40) { paste(f, BOSS, 300, 212); crowd(f, 5, 300); } });
  assert.equal(scenery.counted, 0, "what is glimpsed again in exactly the same way is a part of the scenery");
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
  assert.equal(fill("{boss} @ {map}", { ...event, boss: "Zombie Mushmom" }), "Zombie Mushmom @ Victoria Road · Henesys");
  assert.match(fill("{boss}", event), /משהו גדול/, "an alert by size alone has no name to give");
  assert.ok(NOTIFY.text.includes("{boss}") && !FORMER_TEXTS.includes(NOTIFY.text));
  assert.equal(new Notifier(null, { text: FORMER_TEXTS[0] }).settings.text, NOTIFY.text, "a saved copy of an earlier version's default text gives way to today's");
  assert.equal(new Notifier(null, { text: "mine {name}" }).settings.text, "mine {name}", "the user's own text is kept");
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

await test("by size, a game drawn enlarged on screen does not turn regular monsters into giants", () => {
  // The map says its monsters are 10 pixels a side; on screen the game is drawn twice as big (20).
  const world = { ref: { w: 10, h: 10 }, refName: "Pig", frameScale: 1, mobs: [{ w: 10, h: 10 }] };
  const det = { ...newDetector("outlier"), bySize: true };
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
  const [tag, ...rest] = textLines(img, { x: 28, y: 38, w: 56, h: 78 });
  assert.equal(rest.length, 0);
  assert.ok(Math.abs(tag.x - 34) <= 2 && Math.abs(tag.y - 103) <= 1 && Math.abs(tag.w - 42) <= 4 && tag.h === 7, `where the name is: ${JSON.stringify(tag)}`);
  assert.deepEqual(textLines(img, { x: 148, y: 38, w: 49, h: 44 }), [], "the ghost");
  assert.deepEqual(textLines(img, { x: 218, y: 38, w: 54, h: 64 }), [], "stripes over the whole body are not a tag");
  assert.deepEqual(textLines(img, { x: 100, y: 120, w: 40, h: 40 }), [], "empty ground");
});

await test("the letters of the chat do not make a player of a monster that walks behind them", () => {
  const det = { ...newDetector("outlier"), bySize: true };
  /** The strip above the status bar: the chat's tabs and lines stay, a monster walks behind them, and a player may come too. */
  const run = ({ chat = true, player = false, late = false }) => {
    const mem = {}, seen = [];
    for (let i = 0; i < 70; i++) {
      const img = image(400, 200, [12, 12, 12]);
      const x = 20 + ((i * 4) % 300);
      rect(img, x, 110, 60, 56, [170, 120, 90]);
      if (player) rect(img, 330 - i * 3, 40, 30, 60, [200, 150, 90]), nameTag(img, 320 - i * 3, 101);
      if (chat) {
        nameTag(img, 60, 150, 40); // a tab of the chat window, right under the monsters
        if (!late || i > 40) nameTag(img, 20, 164, 260); // a line of the chat
        if (late && i > 50) nameTag(img, 20, 178, 60); // a short one, a little later
      }
      seen.push(TYPES.outlier.run(det, img, mem, 1000 + i * 200).players ?? 0);
    }
    return seen;
  };
  assert.ok(run({}).every((n) => n === 0), "the chat was there before the monster");
  assert.ok(run({ late: true }).every((n) => n === 0), "a new line of the chat, and a short one under it");
  const both = run({ player: true });
  assert.ok(both.slice(5).filter((n) => n === 1).length >= 60, `the real player is still seen: ${both.join("")}`);
  assert.ok(both.every((n) => n <= 1));
});

/** A window like the game's "change channel": a grid of pale cells, the current channel grey and the chosen one blue. */
function channelWindow(img, { x = 120, y = 60, count = 20, cols = 5, here = 7, chosen = here }) {
  rect(img, x, y, cols * 82 + 20, Math.ceil(count / cols) * 24 + 90, [255, 255, 255]);
  for (let i = 0; i < count; i++) {
    const n = i + 1, cx = x + 14 + (i % cols) * 82, cy = y + 64 + Math.floor(i / cols) * 24;
    rect(img, cx, cy, 68, 20, n === chosen ? [51, 170, 221] : n === here ? [136, 136, 136] : [221, 221, 204]);
    rect(img, cx + 20, cy + 6, 14, 7, [250, 250, 250]); // where the label is
  }
  return img;
}

await test("the channel is read from the game's channel window, and a move to another one is followed", () => {
  const scene = (options) => { const img = image(700, 400, [40, 35, 20]); return options ? channelWindow(img, options) : img; };
  const grid = channelGrid(scene({ here: 7, chosen: 12 }));
  assert.deepEqual([grid.cells.length, grid.cols, Math.round(grid.unit * 10) / 10], [20, 5, 1]);
  assert.equal(channelGrid(scene()), null);
  for (const here of [1, 5, 6, 20]) {
    const watch = new ChannelWatch();
    assert.equal(watch.push(scene({ here }), 0), null, "once is not enough");
    assert.deepEqual(watch.push(scene({ here }), 400), { number: here, sure: true });
    assert.equal(watch.push(scene({ here }), 800), null, "told once");
  }
  const watch = new ChannelWatch(), black = image(700, 400, [0, 0, 0]);
  let now = 0;
  const push = (img) => watch.push(img, now += 400);
  push(scene({ here: 3 })); push(scene({ here: 3 }));
  push(scene({ here: 3, chosen: 8 })); push(scene({ here: 3, chosen: 8 }));
  push(scene());
  assert.deepEqual(push(scene()), { number: null, sure: false }, "closed with another one chosen: moved, or cancelled?");
  assert.deepEqual(push(black), { number: 8, sure: true }, "the screen went black: moved");
  push(scene({ here: 8 })); push(scene({ here: 8 }));
  push(scene()); assert.equal(push(scene()), null, "closed with nothing chosen");
  assert.equal(push(black), null, "a black screen alone, as between two maps, says nothing");
});

await test("a longer list than the game has pictures for still gets its labels", () => {
  const picture = (n) => { const img = { width: n < 10 ? 20 : 25, height: 10, data: new Uint8ClampedArray((n < 10 ? 20 : 25) * 40) }; for (let i = 0; i < img.data.length; i += 4) img.data[i] = img.data[i + 1] = img.data[i + 2] = (n * 37 + i) % 255, img.data[i + 3] = 255; return img; };
  const labels = makeLabels(Array.from({ length: 30 }, (_, i) => picture(i + 1)), 40);
  assert.equal(labels.list.length, 40);
  assert.equal(makeLabels([picture(1)], 40).list.length, 1, "too few to put others together");
});

await test("who came, who left and what they are called", () => {
  const roster = new Roster(), tag = (x, w = 50) => ({ x, y: 100, w, h: 8 });
  let now = 0;
  const step = (tags, times = 1) => { const out = { came: [], left: [] }; for (let i = 0; i < times; i++) { const r = roster.update(tags(i), now += 200); out.came.push(...r.came); out.left.push(...r.left); } return out; };
  assert.equal(step(() => [tag(10)], 3).came.length, 0, "seen for a moment only");
  step(() => [], 10);
  const { came } = step((i) => [tag(100 + i * 8), tag(300 - i * 8, 70)], 8);
  assert.equal(came.length, 2);
  assert.equal(roster.here, 2);
  const one = roster.unread(now);
  assert.equal(roster.heard(one, "Divine8low", 50), false, "read once, not sure");
  assert.equal(roster.heard(one, "DivineBlow", 60), false);
  assert.equal(roster.heard(one, " DivineBlow\n", 60), true, "twice the same");
  assert.equal(roster.visits.filter((v) => v.name === "DivineBlow").length, 1);
  assert.notEqual(roster.unread(now), one, "the other one is next");
  assert.equal(step(() => [], 20).left.length, 0, "names cover each other for a while");
  const { left } = step(() => [], 10);
  assert.equal(left.length, 2);
  assert.ok(left.every((v) => v.gone !== null && v.gone >= v.at));
  const back = step(() => [tag(120)], 6).came[0];
  assert.ok(back && back.name === "");
  const again = roster.unread(now);
  assert.equal(roster.heard(again, "DwvineBlow", 95), false, "one reading alone may be wrong");
  roster.heard(again, "DivineBlow", 90);
  roster.heard(again, "DivineBlow", 90);
  assert.equal(roster.visits.length, 2, "the same name within a minute: the same visit goes on");
  assert.equal(roster.visits.find((v) => v.name === "DivineBlow").gone, null);
  assert.deepEqual(["Nigihayami : hello all", "abc", "x_Nab7_x", "You have gained"].map(asName), ["", "", "xNab7x", ""]);
});

await test("players are ignored: by size a big one is no giant, and they are counted apart", () => {
  const det = { ...newDetector("outlier"), bySize: true };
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

// ---------- Emblems, the map card, the guide, the site's own data snapshot ----------

const atlas = JSON.parse(await readFile(new URL("../data/atlas.json", import.meta.url), "utf8"));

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

  // The boss watch says what it goes by. The boss's own picture: watching at once, nothing to learn first.
  const marked = { ...shared, map: "The Grave of Mushmom", mark: "Dungeon", outliers: 1 };
  assert.equal(stage(marked), "loading", "until the first check has run");
  assert.equal(states(marked), "done done done busy");
  assert.equal(steps(marked)[1].mark, "Dungeon", "a known map carries its town's emblem");
  assert.equal(steps({ ...marked, mark: null })[1].mark, "", "a map without a town still gets one (the compass)");
  assert.equal(steps(shared)[1].mark, undefined);
  const watching = { ...marked, watch: "picture", boss: "Zombie Mushmom" };
  assert.equal(stage(watching), "watching");
  assert.equal(states(watching), "done done done done");
  assert.ok(steps(watching)[3].help.includes("Zombie Mushmom"), "the last step names the boss that is looked for");
  assert.equal(statusText("watching", watching), `${STAGES.watching.text}: The Grave of Mushmom`);
  assert.equal(stage({ ...marked, watch: "loading", why: "loading" }), "loading");
  assert.equal(stage({ ...marked, watch: "both" }), "watching");

  // Nothing can alert: said plainly, each reason in its own words, with what to do about it.
  const said = new Set();
  for (const [facts, why, action] of [
    [{ watch: "none", why: "boss" }, "boss"], [{ watch: "none", why: "off" }, "off"], [{ watch: "none", why: "art" }, "art"], [{ watch: "none", why: "picture" }, "picture"],
    [{ watch: "none", why: "map", mapWarn: true }, "map", "pick"], [{ watch: "none", why: "map", mapAuto: false }, "map", "pick"], [{ watch: "picture", fits: false }, "fit"]]) {
    const f = { ...marked, ...facts };
    assert.equal(stage(f), "blind", why);
    assert.equal(reason(f), why);
    assert.deepEqual([steps(f)[3].state, steps(f)[3].action], ["warn", action], why);
    said.add(statusText("blind", f));
  }
  assert.equal(said.size, 6);
  assert.equal(stage({ ...marked, watch: "none", why: "map" }), "loading", "the map is still being read: not a fault yet");

  // By size alone, when the user switched that on and there is no picture: the regular size is learned first.
  const learning = { ...marked, watch: "size", seen: 12 };
  assert.equal(stage(learning), "learning");
  assert.equal(states(learning), "done done done busy");
  assert.deepEqual(steps(learning)[3].progress, [12, LEARN]);
  const sized = { ...learning, seen: LEARN, bar: { w: 76, h: 70 } };
  assert.equal(stage(sized), "watching");
  assert.ok(steps(sized)[3].help.includes(dims(76, 70)));

  assert.equal(stage({ ...shared, others: 1 }), "watching", "another kind of detector alone also watches");
  assert.equal(stage({ ...watching, alert: true }), "alert");
  assert.equal(stage({ ...base, alert: true }), "alert", "an alert outlives the sharing for a moment");
  assert.notEqual(statusText("alert", { ...watching, alert: true, verified: true }), statusText("alert", { ...watching, alert: true }), "an alert by size alone does not call it the boss");
  for (const name of ["idle", "mark", "loading", "learning", "blind", "watching", "alert"]) assert.ok(STAGES[name].text && STAGES[name].tone);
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

await test("a boss that walks off the screen and back is one alert, until it was away for long", () => {
  const visits = new Visits(), away = 300000, boss = ["0700002"];
  let alerts = 0, t = 0;
  const comes = () => { if (!visits.known(boss, t, away)) alerts += 1; visits.alerted(boss, t); };
  visits.seen(boss, t, away);
  assert.equal(visits.known(boss, t, away), false, "seen, but not alerted about yet");
  comes();
  for (let i = 0; i < 18; i++) { t += 40000; comes(); } // twelve minutes of walking about, 40 seconds out of sight each time
  assert.equal(alerts, 1);
  for (let i = 0; i < 60; i++) { t += 10000; visits.seen(boss, t, away); } // ten minutes on screen do not make it a new one either
  t += 40000; comes();
  assert.equal(alerts, 1);
  t += away; comes();
  assert.equal(alerts, 2, "away for five minutes: a new boss");
  assert.equal(visits.known([...boss, "0700001"], t, away), false, "another boss beside it is news");
  visits.forget(); comes();
  assert.equal(alerts, 3, "another map, channel or share");
});

await test("a part of the picture is cut out with its gray copy", () => {
  const img = { width: 5, height: 4, data: Uint8ClampedArray.from({ length: 80 }, (_, i) => i * 3) };
  img.gray = toGray(img);
  const part = cut(img, { x: 1, y: 2, w: 3, h: 2 });
  assert.deepEqual([part.width, part.height, part.data.length, part.data[0]], [3, 2, 24, img.data[(2 * 5 + 1) * 4]]);
  assert.deepEqual(part.gray, toGray(part));
});

await test("the drawn scene is in the page itself, is the site's own, and can be stopped and switched off", () => {
  for (const name of ["index.html", "en/index.html"]) {
    const html = made.get(name), scene = html.slice(html.indexOf('id="scene"'), html.indexOf('id="legend"'));
    for (const figure of Object.values(FIGURES)) assert.ok(scene.includes(figure), `${name}: every boss is drawn`);
    assert.ok(!/<img|<image|https?:/.test(scene), `${name}: nothing is loaded for it from anywhere`);
    assert.equal([...scene.matchAll(/class="foe [^>]*aria-label="[^"]+"/g)].length, 3, `${name}: every boss has a name to press`);
    assert.ok(/class="scene-pause icon" aria-label="[^"]+"/.test(scene), `${name}: the motion has a stop button`);
    assert.ok(html.includes('id="moodOn"'), `${name}: and a switch in the display settings`);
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
    const block = html.slice(html.indexOf('id="about"'), html.indexOf("<footer"));
    assert.ok(block.indexOf('class="lead"') < block.indexOf("<details"), `${name}: what the tool is stands open`);
    assert.deepEqual([...block.matchAll(/<details class="about-row" id="(\w+)">/g)].map((m) => m[1]), ["how", "bosses", "faq"], `${name}: the rest is closed, in the page itself`);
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

// ---------- The boss fight ----------

/** Paints `rgb` on a box of an image. */
function box(img, x, y, w, h, rgb) { for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) img.data.set(rgb, (j * img.width + i) * 4); }
const GLYPHS = ["01110 10001 10011 10101 11001 10001 01110", "00100 01100 00100 00100 00100 00100 01110", "01110 10001 00001 00110 01000 10000 11111", "11110 00001 00001 01110 00001 00001 11110", "00010 00110 01010 10010 11111 00010 00010", "11111 10000 11110 00001 00001 10001 01110", "00110 01000 10000 11110 10001 10001 01110", "11111 00001 00010 00100 01000 01000 01000", "01110 10001 10001 01110 10001 10001 01110", "01110 10001 10001 01111 00001 00010 01100"];
/** A digit drawn for the tests: an orange filling in a white line, the first of a number bigger. */
function drawDigit(n, first) {
  const dot = first ? 4 : 3, rows = GLYPHS[n].split(" "), w = 5 * dot + 6, h = 7 * dot + 6, img = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  for (const [grow, rgb] of [[3, [0, 0, 0]], [2, [255, 255, 255]], [0, [255, 120, 20]]]) rows.forEach((row, y) => [...row].forEach((c, x) => { if (c === "1") box(img, 3 + x * dot - grow, 3 + y * dot - grow, dot + 2 * grow, dot + 2 * grow, [...rgb, 255]); }));
  return img;
}
const DRAWN = [true, false].flatMap((first) => GLYPHS.map((_, n) => ({ n, first, img: drawDigit(n, first) })));
const DIGITS = DRAWN.map(({ n, first, img }) => makeDigit(img, n, "red", first));
function putNumber(img, value, x, y) {
  for (const { digit, first, x: dx, dy } of layout(value)) {
    const d = DRAWN.find((o) => o.n === digit && o.first === first).img;
    for (let j = 0; j < d.height; j++) for (let i = 0; i < d.width; i++) { const q = (j * d.width + i) * 4; if (d.data[q + 3]) img.data.set(d.data.subarray(q, q + 4), ((y - d.height + dy + j) * img.width + x + dx + i) * 4); }
  }
}
function putGauge(img, x, y, share) {
  box(img, x, y, 50, 10, [0, 0, 0]); box(img, x + 1, y + 1, 48, 8, [255, 255, 255]); box(img, x + 2, y + 2, 46, 6, [0, 0, 0]);
  box(img, x + 3, y + 3, Math.round(44 * share), 4, [20, 205, 20]);
}

await test("damage numbers are read off the picture, and each one is counted once while it goes up", () => {
  const read = (...numbers) => { const img = image(400, 300); for (const [v, x, y] of numbers) putNumber(img, v, x, y); return readNumbers(img, DIGITS, { x0: 0, y0: 0, x1: 400, y1: 300 }); };
  assert.deepEqual(read(), []);
  for (const v of [47, 386, 1250, 2963, 70841]) assert.deepEqual(read([v, 200, 150]).map((n) => n.value), [v]);
  const hits = new Hits(1);
  assert.deepEqual(hits.push(read([1250, 200, 200]), 0).map((h) => h.value), [1250]);
  assert.equal(hits.push(read([1250, 200, 194]), 200).length, 0, "the same number, a little higher");
  assert.deepEqual(hits.push(read([1250, 200, 188], [964, 200, 235]), 400).map((h) => h.value), [964]);
  assert.equal(hits.total, 2214);
});

await test("the small HP bar over the boss says how much is left, also when the picture was moved by a part of a pixel", () => {
  const all = { x0: 0, y0: 0, x1: 200, y1: 100 };
  assert.equal(readGauge(image(200, 100), all), null);
  for (const share of [1, 0.75, 0.4, 0.1]) {
    const img = image(200, 100);
    putGauge(img, 70, 40, share);
    assert.ok(Math.abs(readGauge(img, all).share - share) < 0.03);
    const moved = image(200, 100);
    for (let y = 0; y < 99; y++) for (let x = 0; x < 200; x++) for (let c = 0; c < 3; c++) { const p = (y * 200 + x) * 4 + c; moved.data[p] = img.data[p] * 0.7 + img.data[p + 800] * 0.3; }
    assert.ok(Math.abs((readGauge(moved, all)?.share ?? 9) - share) < 0.05, "a part of a pixel off");
  }
});

await test("the player's MP going down is noticed, coming back is not", () => {
  const status = (figures, fill) => {
    const img = image(700, 500, [60, 63, 70]);
    box(img, 100, 460, 104, 10, [208, 40, 24]); box(img, 208, 460, fill, 10, [74, 127, 214]);
    box(img, 500, 455, 60, 20, [208, 40, 24]); box(img, 605, 455, 60, 20, [74, 127, 214]); // two buttons, further right
    [...String(figures)].forEach((c, i) => GLYPHS[c].split(" ").forEach((row, y) => [...row].forEach((on, x) => { if (on === "1") box(img, 232 + i * 7 + x, 448 + y, 1, 1, [255, 255, 255]); })));
    return img;
  };
  const mp = new MpWatch(1);
  assert.equal(mp.push(status(1004, 100)), false, "the first look");
  assert.equal(mp.push(status(1004, 100)), false);
  assert.equal(mp.push(status(990, 98)), true, "a skill was used");
  assert.equal(mp.push(status(990, 98)), false);
  assert.equal(mp.push(status(1004, 100)), false, "it came back");
  assert.equal(new MpWatch(1).push(image(700, 500)), false, "no status bar in sight");
});

await test("a fight: the bar corrects what the numbers miss, and what follows the player's MP is theirs", () => {
  const boss = { id: "0700002", name: "Zombie Mushmom", hp: 10000 };
  const f = new Fight({ boss, at: 0, watch: 60000, map: "M", channel: "3" });
  assert.deepEqual([f.left, f.done, f.mine, f.by], [null, null, null, null]);
  f.add(200, { hits: [{ value: 1000 }] });
  assert.deepEqual([f.left, f.done, f.by], [0.9, 1000, "numbers"], "by the numbers alone: at least this much damage");
  f.add(1000, { spent: true });
  f.add(1200, { hits: [{ value: 500 }] });
  assert.equal(f.own, 500);
  assert.ok(Math.abs(f.mine - 1 / 3) < 1e-9);
  f.add(5000, { hits: [{ value: 500 }] });
  assert.equal(f.own, 500, "long after: somebody else's");
  f.add(5200, { gauge: { share: 0.5 } });
  assert.equal(f.by, "numbers", "one sight of a bar is not enough");
  f.add(5400, { gauge: { share: 0.5 } });
  assert.deepEqual([f.by, f.left, f.done], ["bar", 0.5, 5000]);
  f.add(5600, { gauge: { share: 0.95 } });
  assert.equal(f.left, 0.5, "HP does not jump up: another monster's bar");
  f.add(5800, { hits: [{ value: 1000 }] });
  assert.equal(f.left, 0.4);
  f.add(6000, { gauge: { share: 0.3 } });
  assert.equal(f.factor, 2, "half of the damage goes unread");
  f.add(6200, { hits: [{ value: 500 }] });
  assert.ok(Math.abs(f.left - 0.2) < 1e-9);
  f.seen(6200);
  assert.equal(f.age(7000), 7000);
  assert.equal(f.age(20000), 6200, "out of sight: the clock waits");
  assert.equal(f.ended(20000), false);
  assert.equal(f.ended(60000), true);
  assert.equal(f.ended(61000), false, "told once");
  assert.ok(f.same(boss, "M", "3", 90000) && !f.same(boss, "M", "4", 90000) && !f.same(boss, "M", "3", 3600000));
  assert.deepEqual(f.entry(), { kind: "boss", at: 0, boss: "Zombie Mushmom", map: "M", channel: "3", watch: 60000, stay: 6200, hp: 10000, left: 0.2, by: "bar", mine: 0.143 });
});

await test("the boss log keeps one row a boss, knows the one before it, and goes into a table safely", () => {
  const kept = {}, store = { get: (k) => kept[k], set: (k, v) => { kept[k] = structuredClone(v); } };
  const log = new BossLog(store), row = { kind: "boss", at: 1000, boss: "A", map: "M", channel: "3", watch: 4321000, stay: 5000, hp: 100, left: 0.5, by: "bar", mine: null };
  log.add(row);
  log.add({ ...row, stay: 9000 });
  log.add({ ...row, at: 9000000, boss: "=1+1" });
  log.add({ kind: "watch", at: 5000000, map: "N, the second", channel: "", watch: 90000 });
  assert.deepEqual(log.rows.map((r) => r.at), [9000000, 5000000, 1000], "the newest first");
  assert.equal(log.rows[2].stay, 9000, "the same boss: its row is brought up to date");
  assert.equal(log.before(9000000, "M", "3").at, 1000);
  assert.equal(log.before(9000000, "M", "4"), null);
  assert.deepEqual(new BossLog(store).rows, log.rows, "kept for the next visit");
  const lines = log.csv(["time", "map"]).split("\r\n");
  assert.equal(lines.length, 5);
  assert.ok(lines[1].includes(",'=1+1,"), "a name is never a formula");
  assert.ok(lines[2].includes('"N, the second"') && lines[3].includes("1:12:01") && lines[3].endsWith("50%,"));
  const watch = new Watch();
  watch.start(0, "M", "3");
  assert.equal(watch.run(4000), 4000);
  assert.equal(watch.stop(4000), null, "too short to mean anything");
  watch.start(0, "M", "3");
  assert.deepEqual(watch.stop(61000), { kind: "watch", at: 0, map: "M", channel: "3", watch: 61000 });
  watch.start(0, "M", "3");
  watch.had = true;
  assert.equal(watch.stop(61000), null, "a boss came: its own row says so");
  assert.deepEqual([clock(0), clock(192000), clock(4321000)], ["00:00", "03:12", "1:12:01"]);
});

await test("one look at a fight gives its new numbers, the bar and the player's MP, and works without digits", () => {
  const img = image(700, 500), boss = { id: "b", x: 300, y: 250, w: 100, h: 110 };
  putNumber(img, 1250, 350, 225);
  putGauge(img, 325, 236, 0.5);
  const got = new FightReader(DIGITS, 1).read(img, boss, 0);
  assert.deepEqual(got.hits.map((h) => h.value), [1250]);
  assert.ok(Math.abs(got.gauge.share - 0.5) < 0.03);
  assert.equal(got.spent, false);
  assert.deepEqual(new FightReader(null, 1).read(img, boss, 0).hits, []);
});

await test("every boss of the data file has its full HP", async () => {
  const atlas = JSON.parse(await readFile(new URL("../data/atlas.json", import.meta.url), "utf8"));
  for (const m of Object.values(atlas.mobs)) if (m.boss) assert.ok(m.hp > 0, m.name);
  assert.equal(atlas.mobs["0700002"].hp, 66640);
  assert.equal(MapData.fromSnapshot(atlas, atlas.maps.find((m) => m.mobs?.["0700002"]).id).mobs.find((m) => m.boss).hp, 66640);
});

console.log(`\n${passed} tests passed`);
