// What the monsters look like: the pictures the boss watch searches the shared
// screen for. They are a monster's own animation frames (standing, walking,
// jumping, being hit, attacking), read straight from maplestory.io like the
// pictures the page shows (see art.js; nothing is copied into this site), and
// each is made ready for findSprite, facing both ways.
// The first half is plain arithmetic, used by tests too; the second half talks
// to the network and needs a browser.
import { flipImage, makeSprite } from "./vision.js";

const BASE = "https://maplestory.io/api/GMS/83/mob";
// The poses a living monster is seen in, the common ones first. Dying is left out: it fades away.
const POSES = [["stand", 8], ["fly", 8], ["move", 8], ["jump", 4], ["hit1", 2], ["attack1", 5], ["attack2", 4], ["attack3", 4], ["skill1", 4]];

/**
 * Which frames to ask for, out of what the service says a monster has
 * ({ stand: 1, move: 6, … }): [[pose, number], …], at most `most`. A long
 * animation is thinned out evenly rather than cut off.
 */
export function framePlan(framebooks, most = 16) {
  const plan = [];
  for (const [pose, cap] of POSES) {
    const count = Number(framebooks?.[pose]) || 0;
    const take = Math.min(count, cap);
    for (let i = 0; i < take; i++) plan.push([pose, take === count ? i : Math.round((i * (count - 1)) / Math.max(1, take - 1))]);
  }
  return plan.slice(0, most);
}

/**
 * Loaded frames ([{ pose, image }], RGBA) as pictures to search for: each one
 * as it is and turned left to right, without the ones that repeat (an
 * animation often shows the same picture twice).
 */
export function spritesOf(frames) {
  const out = [];
  const had = new Set();
  for (const { pose, image } of frames) {
    for (const [flip, img] of [[false, image], [true, flipImage(image)]]) {
      let hash = 2166136261;
      for (let i = 0; i < img.data.length; i += 3) hash = Math.imul(hash ^ img.data[i], 16777619);
      const key = `${img.width}x${img.height}:${hash >>> 0}`;
      if (had.has(key)) continue;
      had.add(key);
      const sprite = makeSprite(img);
      if (sprite) out.push(Object.assign(sprite, { pose, flip }));
    }
  }
  return out;
}

// ---------- In the browser ----------

export const loadImage = (src) => new Promise((ok, fail) => {
  const img = new Image();
  img.crossOrigin = "anonymous"; // the pixels are read, which the service allows every site to do
  img.referrerPolicy = "no-referrer";
  img.onload = () => ok(img);
  img.onerror = () => fail(new Error("no picture"));
  img.src = src;
});

/** A loaded picture's pixels, at `scale` times its own size (the game may be drawn enlarged on screen). */
export function pixelsOf(img, scale = 1) {
  const w = Math.max(1, Math.round(img.naturalWidth * scale)), h = Math.max(1, Math.round(img.naturalHeight * scale));
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.imageSmoothingEnabled = scale !== 1;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);
  return ctx.getImageData(0, 0, w, h);
}

export const getJson = async (url) => {
  const res = await fetch(url, { referrerPolicy: "no-referrer" });
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
};

/**
 * The pictures of monsters, by the number of their art. Each answer is
 * { state, sprites, images }: "ready" with the pictures (`images`: the
 * frames at their own size, { pose, image }, to find out how big the game is
 * drawn), "none" when the monster has
 * no picture to go by, "failed" when the service did not answer (asked again
 * the next time). A frame that does not arrive is asked for once more; when
 * some are still missing, the answer says how many (`missing`) and it is not
 * kept, so the next call asks again. What arrived in full is kept for the
 * visit.
 */
export class Looks {
  constructor({ fetchJson = getJson, image = loadImage, read = pixelsOf } = {}) {
    Object.assign(this, { fetchJson, image, read, kept: new Map() });
  }

  load(art, { scale = 1, most = 16 } = {}) {
    if (!Number.isInteger(art)) return Promise.resolve({ state: "none", sprites: [] });
    const key = `${art}@${scale}@${most}`;
    if (!this.kept.has(key)) {
      this.kept.set(key, this.build(art, scale, most).then((look) => {
        if (look.missing) this.kept.delete(key);
        return look;
      }, () => {
        this.kept.delete(key);
        return { state: "failed", sprites: [] };
      }));
    }
    return this.kept.get(key);
  }

  async build(art, scale, most) {
    const meta = await this.fetchJson(`${BASE}/${art}`);
    const plan = framePlan(meta?.framebooks, most);
    const get = ([pose, n]) => this.image(`${BASE}/${art}/render/${pose}/${n}`).then((img) => ({ pose: pose + n, image: this.read(img, scale), own: () => this.read(img, 1) }), () => null);
    const frames = [];
    for (let i = 0; i < plan.length; i += 4) frames.push(...await Promise.all(plan.slice(i, i + 4).map(get))); // a few at a time: the service is someone else's
    for (let i = 0; i < plan.length; i++) frames[i] ??= await get(plan[i]); // what did not arrive is asked for once more, one at a time
    const got = frames.filter(Boolean);
    if (plan.length && !got.length) throw new Error("no pictures");
    const sprites = spritesOf(got);
    const missing = plan.length - got.length;
    return { state: sprites.length ? "ready" : "none", sprites, images: got.map(({ pose, own }) => ({ pose, image: own() })), ...(missing ? { missing } : {}) };
  }
}
