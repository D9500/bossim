// The light side of the page: while no screen is shared, the empty picture is
// a small night scene, where three bosses of the page's own stand about and
// get knocked back, by themselves every few seconds or by a click. Everything
// here is drawn for this page; none of it is taken from the game or drawn
// after it. The scene is gone, and does nothing, the moment a screen is shown.
import { t } from "./i18n.js";
import { icon } from "./icons.js";

const INK = 'stroke="#1b1436" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round"';
const EYES = (x1, x2, y, r = 3.4) => `<g fill="#fff" ${INK}><circle cx="${x1}" cy="${y}" r="${r + 2.2}"/><circle cx="${x2}" cy="${y}" r="${r + 2.2}"/></g><g fill="#1b1436"><circle cx="${x1 - 1}" cy="${y + .6}" r="${r - 1}"/><circle cx="${x2 - 1}" cy="${y + .6}" r="${r - 1}"/></g>`;
const drawing = (inside) => `<svg viewBox="0 0 88 88" aria-hidden="true">${inside}</svg>`;

/** The bosses, as markup. tools/build-pages.mjs puts them in the page, so they are there before the script. */
export const FIGURES = {
  // A kettle that takes itself seriously: the lid is its helmet, the spout its nose.
  kettlor: drawing(`<g class="steam" fill="none" stroke="#e8ecff" stroke-width="3" stroke-linecap="round" opacity=".75"><path d="M8 30c-4-4 3-7-1-12M16 27c-4-4 3-7-1-12"/></g>
    <path d="M64 40c14-4 18 6 14 15-3 7-10 9-16 8" fill="none" stroke="#1b1436" stroke-width="9" stroke-linecap="round"/><path d="M64 40c14-4 18 6 14 15-3 7-10 9-16 8" fill="none" stroke="#f2a93b" stroke-width="4.4" stroke-linecap="round"/>
    <path d="M28 76v7h-8M56 76v7h8" fill="none" stroke="#1b1436" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="M22 56 6 40l8-6 14 12z" fill="#1f9d94" ${INK}/><path d="M20 58c0-14 9-25 22-25s23 11 23 25c0 13-9 20-23 20s-22-7-22-20z" fill="#2fbfb3" ${INK}/><path d="M26 66c8 5 24 5 33 0" fill="none" stroke="#1f9d94" stroke-width="4" stroke-linecap="round"/>
    <path d="M27 36c2-10 28-10 31 0z" fill="#f2a93b" ${INK}/><circle cx="42.5" cy="24" r="4.6" fill="#ef6351" ${INK}/>${EYES(35, 51, 50)}<path d="M28 41l10 3M58 41l-10 3" ${INK} fill="none"/><path d="M38 63q5-4 10 0" ${INK} fill="none"/>`),
  // A lost sock that came back for the other one.
  sockula: drawing(`<path d="M30 8h30v34c0 5 3 8 8 11l8 6c8 7 3 22-9 22H38c-6 0-10-5-9-12z" fill="#f6f1ff" ${INK}/><path d="M30.5 20h29.5v9H30.2zM29.8 38H60v4c0 2 .5 4 1.6 5.6H29.5z" fill="#e0527d"/><path d="M62 81c-3-9 3-17 13-21l1 .6c8 6 3 20.4-9 20.4z" fill="#e0527d" ${INK}/>
    <path d="M30 8h30v34c0 5 3 8 8 11l8 6c8 7 3 22-9 22H38c-6 0-10-5-9-12z" fill="none" ${INK}/><path d="M26 5.5h38a3 3 0 0 1 3 3V13a3 3 0 0 1-3 3H26a3 3 0 0 1-3-3V8.5a3 3 0 0 1 3-3z" fill="#7c4ddb" ${INK}/>
    ${EYES(38, 53, 33, 3.8)}<path d="M34 53h20c0 9-20 9-20 0z" fill="#4a1230" ${INK}/><path d="M37 53.5l3 5 3-5zM46 53.5l3 5 3-5z" fill="#fff"/><path d="M29 60 15 54M15 54l-6 3M15 54l-4-6" ${INK} fill="none"/>`),
  // A nobleman of the breakfast table.
  toast: drawing(`<path d="M30 74v9h-8M58 74v9h8" fill="none" stroke="#1b1436" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M14 52 5 44M74 52l9-10" ${INK} fill="none"/>
    <path d="M18 42c-9-6-3-20 10-20h32c13 0 19 14 10 20v29a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5z" fill="#b8702a" ${INK}/><path d="M24 40c-7-4-3-12 5-12h30c8 0 12 8 5 12v27a3 3 0 0 1-3 3H27a3 3 0 0 1-3-3z" fill="#f6cf85"/>
    <path d="M52 28h8c7 1 9 8 3 12v9c-5 3-6-3-9-2s-5 3-7-2 8-9 5-17z" fill="#ffe94d" stroke="#e0a51f" stroke-width="1.5"/>
    <path d="M30 4h22v14H30z" fill="#3b2f74" ${INK}/><path d="M30.5 12.5h21v5h-21z" fill="#ef6351"/><path d="M23 18.5h36" stroke="#1b1436" stroke-width="5.5" stroke-linecap="round"/>
    ${EYES(34, 52, 43)}<circle cx="52" cy="43" r="8.6" fill="none" stroke="#f2a93b" stroke-width="2.4"/><path d="M60 47c3 5 1 10 3 15" stroke="#f2a93b" stroke-width="1.8" fill="none"/><path d="M43 55c-4-4-9-2-13 2 5 1 9 2 13 0 4 2 8 1 13 0-4-4-9-6-13-2z" fill="#5b3413" ${INK}/>`),
};

const LAST = 5; // how many hits send a boss flying
const EVERY = 2600; // milliseconds between the hits that come by themselves

export class Scene {
  /** `root`: the scene in the page. `shown()`: whether anybody can see it now. */
  constructor(root, { shown, calm = false }) {
    Object.assign(this, { root, shown, calm, paused: calm, hits: new Map(), turn: 0 });
    this.foes = [...root.querySelectorAll(".foe")];
    this.button = root.querySelector(".scene-pause");
    for (const foe of this.foes) foe.onclick = () => this.hit(foe);
    this.button.onclick = () => this.pause(!this.paused);
    this.pause(this.paused);
    setInterval(() => {
      if (this.paused || document.hidden || !this.shown()) return;
      this.hit(this.foes[this.turn++ % this.foes.length]);
    }, EVERY);
  }

  /** Stops or starts all that moves by itself. A click on a boss still works. */
  pause(on) {
    this.paused = on;
    this.root.classList.toggle("paused", on);
    this.button.replaceChildren(icon(on ? "play" : "pause", { size: 15 }));
    const words = on ? t("הפעל את התנועה בציור") : t("עצור את התנועה בציור");
    this.button.setAttribute("aria-label", words);
    this.button.title = words;
  }

  /** One hit: a number jumps up and the boss is thrown back; the last hit sends it flying, and it drops in again. */
  hit(foe) {
    if (foe.dataset.away) return;
    const count = (this.hits.get(foe) ?? 0) + 1, last = count >= LAST;
    this.hits.set(foe, last ? 0 : count);
    this.number(foe, last);
    if (this.calm) return;
    const body = foe.querySelector("svg"), side = this.foes.indexOf(foe) < this.foes.length / 2 ? 1 : -1; // thrown toward the middle, so nobody leaves the picture
    body.getAnimations().forEach((one) => { if (!(one instanceof CSSAnimation)) one.cancel(); });
    const place = (x, y, turn = 0) => `translate(${x * side}%, ${y}%) rotate(${turn * side}deg)`;
    if (!last) {
      body.animate([
        { transform: place(0, 0), filter: "brightness(2.2)", easing: "cubic-bezier(.2,.7,.4,1)" },
        { transform: place(24, -22, 14), filter: "brightness(1)", offset: 0.28, easing: "cubic-bezier(.6,0,.8,.4)" },
        { transform: place(38, 0, 0), offset: 0.5 },
        { transform: place(38, 0, 0), offset: 0.68, easing: "ease-in-out" },
        { transform: place(0, 0) },
      ], { duration: 1150 });
      return;
    }
    foe.dataset.away = "1";
    body.animate([
      { transform: place(0, 0), filter: "brightness(2.2)", opacity: 1 },
      { transform: place(150, -330, 760), filter: "brightness(1)", opacity: 0, offset: 0.4 },
      { transform: place(0, -330), opacity: 0, offset: 0.72, easing: "cubic-bezier(.5,0,.9,.6)" },
      { transform: place(0, 0), opacity: 1, offset: 0.92 },
      { transform: `${place(0, 4)} scale(1.12, .88)`, opacity: 1, offset: 0.96 },
      { transform: place(0, 0), opacity: 1 },
    ], { duration: 2600 }).finished.catch(() => {}).then(() => { delete foe.dataset.away; });
  }

  number(foe, last) {
    const pop = document.createElement("span");
    pop.className = `pop${last ? " last" : ""}`;
    pop.setAttribute("aria-hidden", "true");
    pop.textContent = String(last ? 9999 : 120 + Math.floor(Math.random() * 800));
    foe.append(pop);
    if (!this.calm) pop.animate([{ transform: "translate(-50%, 30%) scale(.6)", opacity: 0 }, { transform: "translate(-50%, -20%) scale(1.15)", opacity: 1, offset: 0.2 }, { transform: "translate(-50%, -70%)", opacity: 1, offset: 0.65 }, { transform: "translate(-50%, -120%)", opacity: 0 }], { duration: 1000, fill: "forwards" });
    setTimeout(() => pop.remove(), 1000);
  }
}
