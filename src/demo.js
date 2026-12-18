// A made-up "game screen" for trying the system without a game: coins that
// appear and disappear, a health bar that moves, and a moving distraction.

export const COIN = { x0: 100, gap: 90, y: 200, r: 14, slots: 5 };
export const BAR = { x: 40, y: 40, w: 300, h: 18 };
export const MAP = { street: "Victoria Road", name: "Henesys Hunting Ground I" };
const COINS_SEQUENCE = [0, 1, 3, 2, 5, 4];

export function startDemo() {
  const canvas = document.createElement("canvas");
  canvas.width = 960;
  canvas.height = 540;
  const ctx = canvas.getContext("2d");
  const state = { coins: 0, health: 1, step: 0, big: false, bigArrivals: 0 };
  const began = Date.now();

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

    // Monsters: four small ones walk all the time; a giant (110 a side) visits for 8 of every 24 seconds.
    ctx.fillStyle = "#b06cff";
    for (let i = 0; i < 4; i++) {
      const x = 80 + i * 210 + Math.round(70 * Math.sin(t * (0.9 + i * 0.3) + i));
      ctx.fillRect(x, 410 + i * 26, 22, 22);
    }
    const phase = t % 24;
    const big = phase >= 12 && phase < 20;
    if (big && !state.big) state.bigArrivals += 1;
    state.big = big;
    if (big) {
      ctx.fillStyle = "#ff5a3c";
      ctx.fillRect(Math.round(860 - (phase - 12) * 90), 270, 110, 110);
    }

    // The minimap title, as the game shows it top left: street, then map name.
    ctx.fillStyle = "#101828";
    ctx.fillRect(8, 70, 250, 54);
    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 15px Arial, sans-serif";
    ctx.fillText(MAP.street, 16, 92);
    ctx.fillText(MAP.name, 16, 114);

    ctx.fillStyle = "#5fa8ff"; // moves all the time: must not be counted as a coin
    ctx.fillRect(600 + Math.round(120 * Math.sin(t)), 300, 40, 40);
    ctx.fillStyle = "#9fb0c8";
    ctx.font = "20px sans-serif";
    ctx.fillText(`DEMO  coins: ${state.coins}`, 700, 56);
  }

  draw();
  const timer = setInterval(draw, 100);
  const stream = canvas.captureStream(10);
  return { stream, state, stop: () => clearInterval(timer) };
}
