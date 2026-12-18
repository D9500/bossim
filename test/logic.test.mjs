// Run: node test/logic.test.mjs
import assert from "node:assert/strict";
import { changeRatio, colorRatio, dilate, findBlobs, findMatches, shrink, toGray } from "../src/vision.js";
import { TYPES, Tracker, newDetector } from "../src/detectors.js";

let passed = 0;
function test(name, fn) { fn(); passed += 1; console.log("ok  ", name); }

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

test("gray conversion keeps size and brightness order", () => {
  const g = toGray(image(3, 2, [255, 255, 255]));
  assert.deepEqual([g.w, g.h, g.data.length], [3, 2, 6]);
  assert.ok(g.data[0] >= 254 && toGray(image(1, 1, [0, 0, 0])).data[0] === 0);
});

test("finds each appearance once, at the right place", () => {
  const hits = findMatches(toGray(scene), tpl);
  assert.deepEqual(hits.map((h) => [h.x, h.y]).sort((a, b) => a[0] - b[0]), places);
  assert.ok(hits.every((h) => h.score === 1));
});

test("still finds them with noise, and nothing in an empty image", () => {
  const noisy = crop(scene, 0, 0, 200, 80);
  noise(noisy, 12);
  assert.equal(findMatches(toGray(noisy), tpl, { threshold: 0.9 }).length, 3);
  assert.equal(findMatches(toGray(image(200, 80)), tpl).length, 0);
  assert.equal(findMatches(toGray(image(5, 5)), tpl).length, 0, "region smaller than the template");
});

test("a different icon is not counted", () => {
  const other = image(200, 80);
  rect(other, 30, 30, 12, 12, [60, 120, 255]);
  assert.equal(findMatches(toGray(other), tpl).length, 0);
});

test("touching icons are counted separately", () => {
  const row = image(100, 20);
  stamp(row, 4, 4); stamp(row, 16, 4); stamp(row, 28, 4);
  assert.equal(findMatches(toGray(row), tpl).length, 3);
});

test("colour share and change share", () => {
  const bar = image(100, 10, [60, 10, 10]);
  rect(bar, 0, 0, 37, 10, [224, 32, 32]);
  assert.equal(Math.round(colorRatio(bar, [224, 32, 32], 30) * 100), 37);
  const a = toGray(image(10, 10));
  const moved = image(10, 10); rect(moved, 0, 0, 10, 3, [250, 250, 250]);
  assert.equal(changeRatio(a, toGray(moved)), 0.3);
  assert.equal(changeRatio(null, a), 0, "no previous frame yet");
});

test("detector types return a value through one interface", () => {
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

test("the tracker ignores flicker and counts every increase", () => {
  const t = new Tracker(2);
  const events = [0, 0, 1, 0, 0, 2, 2, 2, 3, 3, 1, 1, 2, 2].map((v) => t.push(v)).filter(Boolean);
  assert.deepEqual(events.map((e) => [e.from, e.to, e.added]), [[0, 2, 2], [2, 3, 1], [3, 1, 0], [1, 2, 1]]);
  assert.equal(t.count, 4);
  const late = new Tracker(2);
  [3, 3, 3].forEach((v) => late.push(v));
  assert.equal(late.count, 0, "what was already on screen at the start is the baseline");
});

test("blobs are found with their size", () => {
  const w = 20, h = 10, mask = new Uint8Array(w * h);
  for (const [x, y] of [[1, 1], [2, 1], [1, 2], [10, 5], [11, 5], [12, 5], [12, 6], [19, 9]]) mask[y * w + x] = 1;
  assert.deepEqual(findBlobs(mask, w, h, 2), [{ x: 10, y: 5, w: 3, h: 2, area: 4 }, { x: 1, y: 1, w: 2, h: 2, area: 3 }]);
  assert.equal(shrink({ w: 4, h: 2, data: Uint8Array.from([0, 100, 200, 200, 100, 0, 200, 200]) }, 2).data.join(), "50,200");
  assert.equal(dilate(Uint8Array.from([0, 0, 0, 0, 1, 0, 0, 0, 0]), 3, 3).join(""), "010111010");
});

test("a giant among small monsters is counted once per arrival", () => {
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
  assert.match(out.info, /גודל רגיל/, "the usual size was learned");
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

console.log(`\n${passed} tests passed`);
