// A made-up "game screen" for trying the page without a game. It shows a real
// boss map of the game: the map's regular monsters walk about, and its boss
// visits for 8 of every 24 seconds. The monsters are the game's own pictures,
// loaded from maplestory.io like the other pictures of the page. When they
// cannot be had (pictures are switched off, or the service does not answer),
// the demo's own drawn figures stand in, and they are then also the pictures
// the boss watch looks for (`looks`), so the demo works either way. Coins that
// come and go and a health bar that moves are there for the general-purpose
// detectors.
import { spritesOf } from "./looks.js";
import { layout } from "./damage.js";

export const COIN = { x0: 100, gap: 90, y: 200, r: 14, slots: 5 };
export const BAR = { x: 40, y: 40, w: 300, h: 18 };
export const MAP = { street: "Dungeon", name: "The Grave of Mushmom" };
/** Who is on the demo screen: its number in the game data, the number of its pictures at the picture service, the frames of its walk. */
export const CAST = {
  regular: { id: "0000021", art: 2230101, frames: 4 }, // Zombie Mushroom
  boss: { id: "0700002", art: 6300005, frames: 6 }, // Zombie Mushmom
};
// The demo's own figures: drawn here out of big square dots, in the demo's own
// colours, about as big as the monsters they stand in for. They are not the
// game's art. B body, E eye, L belly, F foot, H horn; the last row is the feet
// of each of the two walking steps.
const FIGURES = {
  regular: {
    dot: 5, colors: { B: "#b06cff", E: "#1a1030", L: "#e3ccff", F: "#6d3fb0" },
    rows: ["....BBBB....", "..BBBBBBBB..", ".BBBBBBBBBB.", "BBBBBBBBBBBB", "BBEEBBBBEEBB", "BBEEBBBBEEBB", "BBBBLLLLBBBB", "BBBLLLLLLBBB", ".BBLLLLLLBB.", ".BBBBBBBBBB."],
    feet: ["..FFF..FFF..", ".FFF....FFF."],
  },
  boss: {
    dot: 9, colors: { B: "#ff5a3c", E: "#2a0d08", L: "#ffd0b8", F: "#a8321c", H: "#ffd84a" },
    rows: [".H.........H.", ".HH.......HH.", "..BBBBBBBBB..", ".BBBBBBBBBBB.", "BBEEEBBBEEEBB", "BBEEEBBBEEEBB", "BBBBBBBBBBBBB", "BBBLLLLLLLBBB", "BBBLLLLLLLBBB", ".BBBBBBBBBBB."],
    feet: ["..FFF...FFF..", ".FFF.....FFF."],
  },
};
const BASE = "https://maplestory.io/api/GMS/83/mob";
const FULL = 66640; // the HP of Zombie Mushmom
const COINS_SEQUENCE = [0, 1, 3, 2, 5, 4];
const WAIT = 6000; // how long the pictures may take before the blocks stand in

const loadImage = (src) => new Promise((done) => {
  const img = new Image();
  img.crossOrigin = "anonymous"; // the picture goes into a canvas that is read back
  img.referrerPolicy = "no-referrer";
  img.onload = () => done(img);
  img.onerror = () => done(null);
  img.src = src;
});

/** A figure's two walking steps, each drawn on a small canvas of its own. */
function drawn({ dot, colors, rows, feet }) {
  return feet.map((last) => {
    const lines = [...rows, last];
    const canvas = Object.assign(document.createElement("canvas"), { width: lines[0].length * dot, height: lines.length * dot });
    const c = canvas.getContext("2d", { willReadFrequently: true });
    lines.forEach((line, y) => [...line].forEach((mark, x) => {
      if (mark === ".") return;
      c.fillStyle = colors[mark];
      c.fillRect(x * dot, y * dot, dot, dot);
    }));
    return canvas;
  });
}

/** The frames of a monster's walk, or null when one of them cannot be had in time. */
async function walk({ art, frames }) {
  const all = Promise.all(Array.from({ length: frames }, (_, n) => loadImage(`${BASE}/${art}/render/move/${n}`)));
  const list = await Promise.race([all, new Promise((done) => setTimeout(() => done(null), WAIT))]);
  return list?.every(Boolean) ? list : null;
}

/**
 * Starts the demo screen. `art`: whether the monsters' pictures may be loaded.
 * Resolves to { stream, state, looks, stop }. `state.pictures` says whether
 * the monsters are drawn with the game's pictures; when they are not, `looks`
 * holds the demo's own figures as the pictures to look for, by monster
 * ({ [id]: { state: "ready", sprites } }, as the boss watch takes them).
 * `numbers`: the digits of the damage numbers (see digitPictures in
 * damage.js), or a promise of them; without them the boss takes damage, and
 * its HP bar says so, but no numbers jump up.
 */
export async function startDemo({ art = true, numbers = null } = {}) {
  const digits = await Promise.race([numbers, new Promise((done) => setTimeout(() => done(null), WAIT))]).catch(() => null);
  const loaded = art ? await Promise.all([walk(CAST.regular), walk(CAST.boss)]) : [null, null];
  const pictures = Boolean(loaded[0] && loaded[1]);
  const [regular, boss] = pictures ? loaded : [drawn(FIGURES.regular), drawn(FIGURES.boss)];
  const looks = pictures ? null : Object.fromEntries([[CAST.regular.id, regular], [CAST.boss.id, boss]].map(([id, steps]) => [id, {
    state: "ready",
    sprites: spritesOf(steps.map((step, n) => ({ pose: `move${n}`, image: step.getContext("2d").getImageData(0, 0, step.width, step.height) }))),
  }]));
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false; // the pictures are drawn pixel for pixel, as the game draws them
  const state = { coins: 0, health: 1, step: 0, big: false, bigArrivals: 0, pictures, fight: null };
  const began = Date.now();

  /** A monster standing on `feet` with its middle at `x`, facing left unless `right`: frame `n` of its walk (a picture, or a drawn figure). */
  function put(frames, n, x, feet, right) {
    const img = frames[n % frames.length];
    const w = img.naturalWidth ?? img.width, h = img.naturalHeight ?? img.height;
    const left = Math.round(x - w / 2), top = feet - h;
    if (!right) return void ctx.drawImage(img, left, top);
    ctx.save();
    ctx.translate(left + w, top);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }

  /** A damage number with its middle at `x`, standing on `y`. */
  function putNumber(value, x, y, alpha) {
    ctx.globalAlpha = alpha;
    for (const { digit, first, x: dx, dy } of layout(value)) {
      const { img } = digits.find((d) => d.digit === digit && d.first === first && d.kind === "red");
      ctx.drawImage(img, Math.round(x) + dx, Math.round(y) - img.naturalHeight + dy);
    }
    ctx.globalAlpha = 1;
  }

  /** The fight of one visit: the player and somebody else hit the boss in turn, and the numbers jump up. `phase`: seconds since the boss came. */
  function drawFight(phase, x, top) {
    const fight = (state.fight ??= { left: FULL, dealt: 0, own: 0, mp: 1004, next: 1, hits: [] });
    while (phase >= fight.next) {
      const mine = fight.hits.length % 2 === 0, value = 2400 + ((fight.hits.length * 733) % 1500);
      fight.hits.push({ value, born: fight.next });
      fight.left -= value;
      fight.dealt += value;
      if (mine) { fight.own += value; fight.mp -= 14; }
      fight.next += 0.5;
    }
    if (digits) for (const { value, born } of fight.hits) {
      const age = phase - born;
      if (age < 1) putNumber(value, x, top - 8 - age * 40, age < 0.6 ? 1 : Math.max(0, 1 - (age - 0.6) / 0.4));
    }
    // The small HP bar over its head, as the game draws it.
    const left = Math.round(x) - 25;
    ctx.fillStyle = "#000"; ctx.fillRect(left, top - 2, 50, 10);
    ctx.fillStyle = "#fff"; ctx.fillRect(left + 1, top - 1, 48, 8);
    ctx.fillStyle = "#000"; ctx.fillRect(left + 2, top, 46, 6);
    ctx.fillStyle = "#00d000"; ctx.fillRect(left + 3, top + 1, Math.round((44 * Math.max(0, fight.left)) / FULL), 4);
  }

  /** The player's HP and MP at the bottom, as in the game. */
  function drawStatus() {
    const mp = state.fight?.mp ?? 1004;
    ctx.fillStyle = "#3c3f46"; ctx.fillRect(0, 508, 960, 32);
    ctx.fillStyle = "#c1c1c1"; ctx.fillRect(300, 526, 108, 10); ctx.fillRect(408, 526, 106, 10);
    ctx.fillStyle = "#d02818"; ctx.fillRect(300, 526, 104, 10);
    ctx.fillStyle = "#4a7fd6"; ctx.fillRect(408, 526, Math.round((104 * mp) / 1004), 10);
    ctx.fillStyle = "#fff"; ctx.font = "bold 10px Arial, sans-serif";
    ctx.fillText("HP [1480/1480]", 302, 520);
    ctx.fillText(`MP [${mp}/1004]`, 410, 520);
  }

  function draw() {
    const t = (Date.now() - began) / 1000;
    state.step = Math.floor(t / 2);
    state.coins = COINS_SEQUENCE[state.step % COINS_SEQUENCE.length];
    state.health = 0.6 + 0.4 * Math.sin(t / 3);

    ctx.fillStyle = "#1b2230";
    ctx.fillRect(0, 0, 960, 540);
    ctx.fillStyle = "#263247";
    ctx.fillRect(0, 380, 960, 160);

    ctx.fillStyle = "#3a0d0d";
    ctx.fillRect(BAR.x, BAR.y, BAR.w, BAR.h);
    ctx.fillStyle = "#e02020";
    ctx.fillRect(BAR.x, BAR.y, Math.round(BAR.w * state.health), BAR.h);

    for (let i = 0; i < state.coins; i++) {
      const x = COIN.x0 + i * COIN.gap;
      ctx.fillStyle = "#b8860b";
      ctx.beginPath(); ctx.arc(x, COIN.y, COIN.r, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffd84a";
      ctx.beginPath(); ctx.arc(x, COIN.y, COIN.r - 4, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#b8860b";
      ctx.fillRect(x - 2, COIN.y - 6, 4, 12);
    }

    // Four regular monsters walk to and fro all the time, each on its own stretch of the ground.
    const pace = Math.floor(t / (pictures ? 0.18 : 0.36)); // two drawn steps take as long as a few frames of the real walk
    for (let i = 0; i < 4; i++) {
      const swing = t * (0.5 + i * 0.13) + i;
      put(regular, pace + i, 110 + i * 220 + Math.round(60 * Math.sin(swing)), [440, 492, 462, 504][i], Math.cos(swing) > 0);
    }
    // The boss crosses the screen from right to left for 8 of every 24 seconds.
    const phase = t % 24;
    const big = phase >= 12 && phase < 20;
    if (big && !state.big) state.bigArrivals += 1;
    state.big = big;
    if (big) {
      const x = Math.round(880 - (phase - 12) * 95), img = boss[pace % boss.length];
      put(boss, pace, x, 378, false);
      drawFight(phase - 12, x, 378 - (img.naturalHeight ?? img.height) - 14);
    } else state.fight = null;

    // The minimap title, as the game shows it top left: street, then map name.
    ctx.fillStyle = "#101828";
    ctx.fillRect(8, 70, 250, 54);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px Arial, sans-serif";
    ctx.fillText(MAP.street, 16, 92);
    ctx.fillText(MAP.name, 16, 114);

    ctx.fillStyle = "#5fa8ff"; // moves all the time: must not be counted as a coin
    ctx.fillRect(600 + Math.round(120 * Math.sin(t)), 220, 40, 40);
    ctx.fillStyle = "#9fb0c8";
    ctx.font = "20px sans-serif";
    ctx.fillText(`DEMO  coins: ${state.coins}`, 700, 56);
    drawStatus();
  }

  draw();
  const timer = setInterval(draw, 100);
  const stream = canvas.captureStream(10);
  return { stream, state, looks, stop: () => clearInterval(timer) };
}
