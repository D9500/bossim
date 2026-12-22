// The page: start/stop, drawing regions on the preview, detector cards, log.
import { Engine } from "./engine.js";
import { TYPES, Tracker, newDetector } from "./detectors.js";
import { toGray } from "./vision.js";
import { startDemo } from "./demo.js";
import { PlayersDesk } from "./playersui.js";
import { CREDIT, MapData, worldOf } from "./mapinfo.js";
import { MapWatcher } from "./mapwatch.js";
import { ShotPlan, shotName } from "./shots.js";
import { youtubeId } from "./song.js";
import { DEFAULTS as NOTIFY, Notifier, validWebhook } from "./notify.js";
import { fillIcons, icon, owl } from "./icons.js";
import { Scene } from "./scene.js";
import { TOWNS, emblem, townOf } from "./towns.js";
import { ART_CREDIT, showPictures } from "./art.js";
import { Looks } from "./looks.js";
import { bossBlock, bossCards, bossMaps, chart, dims, mapHead, roster } from "./mapcard.js";
import { drawGuide, drawStatus, stage, statusText, steps } from "./guide.js";
import { Banner, addRow, applyTheme, dataDate, drawNews, followSystem, logRow, newsLine } from "./view.js";
import { BossDesk } from "./fightui.js";
import { inEveryLanguage, locale, rtl, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

// The saved-settings names below keep "screen-vision" (also the IndexedDB name and the picker id): users' boss log, song and webhook live under them on this same origin, and a rename would lose them.
const STORE = "screen-vision.detectors";
const MAX_TEMPLATE = 128; // pixels a side
const PAGE_TITLE = document.title; // the title the page was built with, in its own language
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches; // no gliding scroll for whoever asked for less motion

// Small things kept in this browser between visits.
const kept = {
  get(key) { try { return JSON.parse(localStorage.getItem(`screen-vision.${key}`)); } catch { return null; } },
  set(key, value) { try { localStorage.setItem(`screen-vision.${key}`, JSON.stringify(value)); } catch { /* full or unavailable */ } },
};

// How the page looks. Nothing in here changes what is detected.
const viewSettings = { theme: "auto", art: true, guide: "auto", fps: 5, news: "", ...(kept.get("view") ?? {}) };
const keepView = () => kept.set("view", viewSettings);
applyTheme(viewSettings.theme);
followSystem(() => viewSettings.theme);
showPictures(viewSettings.art !== false);
fillIcons();
const owlNode = owl(44);
$("owl").append(owlNode);

const engine = new Engine();
if ([2, 5, 10, 15].includes(viewSettings.fps)) engine.fps = viewSettings.fps;
const view = $("view");
const vctx = view.getContext("2d");
const cards = new Map(); // detector id -> the parts of its card that change
let mode = null; // { step: "region" | "template" | "color", det }
let drag = null; // { x0, y0, x1, y1 } as shares of the frame
let corner = null; // the first corner, when an area is marked by two clicks instead of a drag
let key = null; // { x, y, w, h }: the rectangle the keyboard is moving
let opener = null; // what had the focus before marking began: it gets the focus back
let demo = null;
let mapInfo = null; // the current map, as the map data gives it
let mapShown = null; // the same, with the size "regular" means after the user's say on its bosses
// A map's boss raises the alert when it is found on screen, unless the user
// unticked it on the map card: then it is one more regular monster of its map.
const bossOff = new Set(kept.get("bossOff") ?? []); // monster ids
let mapWarn = false; // the map's name could not be read off the screen
let guided = false; // the four steps were completed once since sharing began
let pictured = false; // a shared picture was shown at least once: the drawn scene made way for it

const HINT_STAYS = 12000; // milliseconds a word of confirmation stays under the picture
const WARN_STAYS = 15000; // and a warning said while a screen is read: the key to the frames waits behind it
let hintTimer = null;
/**
 * The line under the picture: what to do now, or what just happened. It stands where the key to the
 * picture's frames is, which gives way meanwhile, so nothing that is said moves the picture. A plain
 * word of confirmation leaves by itself, and so does a warning said while a screen is read (a standing
 * one would hide the key for the rest of the watch; its cause is said again at the next alert). A warning
 * said with no screen read, what is said while an area is being marked, and what is asked to be kept
 * (`keep`) stay until something else is said.
 */
function hint(text, warn = false, keep = false) {
  clearTimeout(hintTimer);
  $("hint").textContent = text;
  $("hint").classList.toggle("warn", warn);
  if (text && !keep && !mode && (!warn || engine.running)) hintTimer = setTimeout(() => hint(""), warn ? WARN_STAYS : HINT_STAYS);
}

// ---------- Moving between the page's layouts ----------

const stillness = matchMedia("(prefers-reduced-motion: reduce)");
const GLIDE_REST = 800; // milliseconds at most that the reading of the screen waits for a glide
let glides = 0; // how many glides were begun: the last one ends the reading's rest
/**
 * Runs `change`, which moves or resizes whole parts of the page. Where the browser can, the parts
 * glide to their new places instead of jumping (its view transitions; styles.css names the parts).
 * Not while an area is being marked or a dialog is open, and not for whoever asked for less
 * motion. `change` may run a moment later, so it sets what is wanted by then (see `want`), not what was
 * wanted when it was asked for. The reading of the screen rests while the parts glide (`Engine.rest`,
 * which keeps the rests short and apart): no glide begins when an alert goes off, so no alert waits.
 */
function morph(change) {
  if (!document.startViewTransition || stillness.matches || document.hidden || mode || document.querySelector("dialog[open]")) return void change();
  const mine = ++glides;
  try {
    engine.rest(GLIDE_REST); // a check of the screen and a glide do not share the thread well: the reading waits out the glide
    const glide = document.startViewTransition(change);
    glide.ready.catch(() => {}); // skipped, when another change came on its heels: the change itself is made all the same
    glide.finished.finally(() => { if (mine === glides) engine.rest(0); });
  } catch {
    engine.rest(0);
    change();
  }
}

// The banner that an alert raises. Its button stops the song, like the pause button.
const banner = new Banner($("banner"), { onMute: () => { songUntil = 0; pauseSong(); }, onClose: () => refresh() });

// ---------- Where things stand: the status pill, the mascot and the four steps ----------

function facts() {
  const outliers = engine.detectors.filter((d) => d.type === "outlier");
  const first = outliers[0];
  const result = first && engine.running ? engine.results.get(first.id) : null;
  const looks = engine.world?.looks ?? {};
  return {
    sharing: engine.running,
    demo: Boolean(demo),
    picking: Boolean(mode),
    map: mapInfo?.name ?? null,
    mark: mapInfo?.mark ?? null,
    mapAuto: watcher.auto,
    mapWarn,
    outliers: outliers.length,
    others: engine.detectors.length - outliers.length,
    watch: result?.watch ?? null,
    why: result?.why ?? null,
    boss: (engine.world?.bosses ?? []).filter((m) => looks[m.id]?.sprites?.length).map((m) => m.name).join(", "),
    fits: result?.fits ?? null,
    alert: banner.fresh,
  };
}

/** A step's button in the guide. */
function act(step) {
  if (step === "share") shareScreen();
  else if (step === "mark") beginAdd("outlier");
  else if (step === "pick") {
    $("mapMore").open = true; // the field is in there
    $("mapName").scrollIntoView({ block: "center", behavior: calm ? "auto" : "smooth" });
    $("mapName").focus({ preventScroll: true });
  }
}

/** Brings the status pill, the mascot, the guide and the layout up to date. Cheap: it runs on every frame. */
function refresh() {
  const f = facts();
  const name = stage(f);
  if (!f.sharing) guided = false;
  else if (name === "watching" || name === "alert") guided = true;
  drawStatus($("status"), owlNode, name, f);
  if (document.body.dataset.stage !== name) document.body.dataset.stage = name; // the picture's frame turns rose while an alert is up

  // The guide is there until the watch is on; what a new map brings (its pictures loading, no boss in it) does not bring it back.
  const guide = viewSettings.guide === "on"
    || (viewSettings.guide !== "off" && (name === "idle" || name === "mark" || (["loading", "blind"].includes(name) && !guided)));
  if (guide) drawGuide($("guide"), steps(f), act);
  layout(f, name, guide);

  const title = name === "alert" ? `(!) ${statusText(name, f)} · ${PAGE_TITLE}` : PAGE_TITLE;
  if (document.title !== title) document.title = title;
}

// ---------- What is on the page, and where ----------

let laid = ""; // what the layout was last set for
let want = null; // the layout that is wanted now: { phase, feeds, compact, guide, legend }
let folded = null; // whether the map card's details were last closed by the page itself

/**
 * Works out the layout, and sets it when it changed. phase: "idle" (nothing is shared), "setup"
 * (shared, the watch not on yet) or "watch". The two logs take their place once there is something
 * for them: a watch, or rows from before. While the watch is on and its map is known, the map card
 * keeps to the map's name and its boss, so the watch's own card stays in sight next to the picture.
 */
function layout(f, name, guide) {
  const phase = !f.sharing ? "idle" : guided ? "watch" : "setup";
  // The logs: once a watch was on, and before that when a watch cannot alert yet. While no area is marked they step aside: the picture is what is worked on.
  const feeds = f.sharing ? (guided && name !== "mark") || (name === "blind" && f.outliers + f.others > 0) : Boolean($("log").firstElementChild) || players.any;
  const compact = phase === "watch" && Boolean(f.map);
  const legend = f.sharing && f.outliers > 0;
  const key = [phase, feeds, compact, guide, legend, pictured].join();
  if (key === laid) return;
  const first = !laid;
  laid = key;
  want = { phase, feeds, compact, guide, legend };
  $("guideToggle").setAttribute("aria-pressed", String(guide));
  $("share").classList.toggle("primary", !f.sharing); // once a screen is shared, sharing another one is no longer the next step
  $("demo").hidden = f.sharing; // a way to try the page before a screen is shared; while one is, it only takes room in the header
  $("stop").hidden = !f.sharing; // and the other way round: there is nothing to stop yet
  if (first) setLayout(); else morph(setLayout);
}

function setLayout() {
  const { phase, feeds, compact, guide, legend } = want;
  // feeds: "on" while a watch is on (the logs are fitted into the first screen), "under" otherwise (they follow the picture at their own height)
  Object.assign(document.body.dataset, { view: phase, feeds: !feeds ? "off" : phase === "watch" ? "on" : "under", compact: compact ? "on" : "off" });
  $("guide").hidden = !guide;
  $("legend").hidden = !legend;
  $("feeds").hidden = !feeds;
  $("empty").hidden = pictured;
  view.parentElement.classList.toggle("pictured", pictured);
  if (folded !== compact) $("mapMore").open = !(folded = compact); // a fold the user opened by hand stays open until the watch begins or ends
}

// ---------- Start and stop ----------

async function start(getStream) {
  engine.stop();
  try {
    await engine.start(await getStream());
    loadLooks(); // the map may be the one from before, and what is looked for depends on what is shared: a demo screen can bring its own figures
    $("stop").disabled = false;
    pictured = true;
    hint("");
    if (watcher.auto && !watcher.current) mapStatus(t("קורא את שם המפה מהמסך…"));
  } catch (err) {
    hint(err.name === "NotAllowedError" ? t("השיתוף בוטל.") : t`לא ניתן להתחיל: ${err.message}`, err.name !== "NotAllowedError");
  }
  refresh();
}

const shareScreen = () => {
  if (!navigator.mediaDevices?.getDisplayMedia) return hint(t("הדפדפן הזה לא תומך בשיתוף מסך. פתח את הדף ב-Chrome במחשב."), true);
  start(() => navigator.mediaDevices.getDisplayMedia({ video: { frameRate: { ideal: 15 } }, audio: false }));
};
const runDemo = () => {
  hint(t("מכין את מסך ההדגמה…"));
  start(async () => (demo = await startDemo({ art: viewSettings.art !== false, numbers: desk.digits() })).stream); // with the monsters' pictures, unless they are switched off
};
$("share").onclick = $("emptyShare").onclick = shareScreen;

// ---------- Passing the page on ----------

// A phone's browser cannot share a game's screen. Whoever opens the link there is told so at once, and can send the link on to a computer.
const canShareScreen = Boolean(navigator.mediaDevices?.getDisplayMedia);
if (!canShareScreen) {
  $("empty").querySelector("span").textContent = t("כאן אין שיתוף מסך. Bossim עובד ב-Chrome או ב-Edge במחשב: שלח לעצמך את הקישור, או נסה כאן את מסך ההדגמה.");
  $("emptyShare").hidden = true;
  $("emptyInvite").hidden = false;
}
/** Hands over the page's address: the phone's own share sheet where there is one, the clipboard otherwise. */
async function invite() {
  const url = document.querySelector('link[rel="canonical"]')?.href ?? `${location.origin}${location.pathname}`;
  try {
    if (!canShareScreen && navigator.share) return await navigator.share({ title: PAGE_TITLE, url });
    await navigator.clipboard.writeText(url);
    hint(t("הקישור הועתק. אפשר להדביק אותו לחברים."));
  } catch (err) {
    if (err.name !== "AbortError") hint(t`הקישור לדף: \u2066${url}\u2069`, false, true); // the share sheet was closed: nothing to say; no clipboard: the address itself, which stays to be copied by hand
  }
}
$("invite").onclick = $("emptyInvite").onclick = invite;
$("demo").onclick = $("emptyDemo").onclick = runDemo;
$("stop").onclick = () => engine.stop();

/** The last frame stays on the page after a stop: it is dimmed, so it does not look live. */
function drawStopped() {
  if (!engine.canvas.width) return;
  draw();
  vctx.fillStyle = "rgba(9, 11, 26, .62)";
  vctx.fillRect(0, 0, view.width, view.height);
  vctx.font = `600 ${Math.max(18, Math.round(view.width / 34))}px Rubik, "Segoe UI", sans-serif`;
  vctx.textAlign = "center";
  vctx.textBaseline = "middle";
  vctx.direction = rtl ? "rtl" : "ltr";
  vctx.fillStyle = "#fff";
  vctx.fillText(t("הקריאה נעצרה"), view.width / 2, view.height / 2);
}

engine.addEventListener("stop", () => {
  demo?.stop();
  demo = null;
  mode = drag = null;
  mapWarn = false;
  $("stop").disabled = true;
  setPicking();
  hint(t("הקריאה נעצרה. המונים והיומן נשמרו עד שתאפס אותם."), false, true);
  drawStopped();
});

// ---------- Saving the detectors (not the counters) ----------

const FORMER_NAMES = { outlier: ["חריג גודל", "Size outlier"] }; // until release 11
const pack = (u8) => btoa(Array.from(u8, (b) => String.fromCharCode(b)).join(""));
const unpack = (text) => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

function save() {
  const plain = engine.detectors.map((d) => ({ ...d, template: d.template && { ...d.template, data: pack(d.template.data) } }));
  try { localStorage.setItem(STORE, JSON.stringify(plain)); } catch { /* storage unavailable: keep working */ }
}

function load() {
  try {
    for (const d of JSON.parse(localStorage.getItem(STORE) ?? "[]")) {
      if (!TYPES[d.type]) continue;
      if (d.template) d.template.data = unpack(d.template.data);
      const det = { ...structuredClone(TYPES[d.type].defaults), ...d }; // settings added since it was saved
      // A name the page gave it follows the page: from another language, or from
      // what this kind of detector was called before. A name the user wrote is left alone.
      const [, word, number] = /^(.*) (\d+)$/.exec(det.name ?? "") ?? [];
      const label = TYPES[det.type].label;
      if (word && word !== label && (inEveryLanguage(label).includes(word) || FORMER_NAMES[det.type]?.includes(word))) det.name = `${label} ${number}`;
      engine.addDetector(det);
      addCard(det);
    }
  } catch { /* nothing saved, or not readable */ }
}

// ---------- Adding a detector by drawing on the preview ----------

// The boss watch is what this page is for, so it is the one main button;
// the general-purpose detectors sit one level down.
$("add").replaceChildren(); // the page's own copy of the main button only kept its place
const addButtons = Object.entries(TYPES).map(([type, info]) => {
  const main = type === "outlier";
  const button = el("button", { type: "button", title: info.about, className: main ? "primary" : "small", onclick: () => beginAdd(type) }, icon("plus", { size: 16 }), info.label);
  button.dataset.type = type;
  $(main ? "add" : "addMore").append(button);
  return button;
});

function setPicking() {
  view.classList.toggle("picking", Boolean(mode));
  // While an area is being marked the picture takes the keyboard: it can be focused, and says so to a screen reader.
  view.tabIndex = mode ? 0 : -1;
  view.setAttribute("role", mode ? "application" : "img");
  view.setAttribute("aria-label", mode ? t("סימון אזור על תמונת המסך המשותף") : t("תמונת המסך המשותף, עם מסגרות סביב מה שזוהה"));
  if (!mode) {
    corner = key = null;
    if (document.activeElement === view && opener?.isConnected) opener.focus({ preventScroll: true }); // a button that is gone leaves the keyboard on the picture
    opener = null;
  }
  for (const b of addButtons) b.classList.toggle("on", mode?.det.type === b.dataset.type);
  refresh();
}

function beginAdd(type) {
  if (!engine.running) return hint(t("קודם שתף מסך או הפעל את מסך ההדגמה."), true);
  mode = { step: "region", det: newDetector(type) };
  opener = document.activeElement;
  setPicking();
  hint(t`${TYPES[type].label}: סמן על התמונה את האזור שבו לחפש. אפשר בגרירה, בשתי לחיצות בפינות נגדיות, או במקלדת: החצים מזיזים מלבן, Shift עם החצים משנה את גודלו ו-Enter מאשר. Esc מבטל.`);
  view.scrollIntoView({ block: "nearest", behavior: calm ? "auto" : "smooth" });
  view.focus({ preventScroll: true }); // the keyboard marks on the picture itself
}

function finishAdd() {
  const det = mode.det;
  mode = null;
  engine.addDetector(det);
  addCard(det);
  save();
  setPicking();
  hint(t`"${det.name}" נוסף.`);
}

/** Adds a ready detector. Used by the drawing flow's last step and by tests. */
export function addReady(type, region, extra = {}) {
  const det = { ...newDetector(type), region, ...extra };
  engine.addDetector(det);
  addCard(det);
  save();
  return det;
}

/** Cuts a gray template out of the newest frame. `rect` is in shares of the frame. */
export function cutTemplate(rect) {
  const p = engine.pixels(rect);
  const gray = toGray(engine.ctx.getImageData(p.x, p.y, p.w, p.h));
  return { ...gray, frameWidth: engine.canvas.width };
}

const share = (e) => {
  const box = view.getBoundingClientRect();
  const clamp = (n) => Math.min(1, Math.max(0, n));
  return { x: clamp((e.clientX - box.left) / box.width), y: clamp((e.clientY - box.top) / box.height) };
};
const dragRect = () => ({ x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), w: Math.abs(drag.x1 - drag.x0), h: Math.abs(drag.y1 - drag.y0) });

/** What a finished mark means, however it was made: dragged, clicked corner by corner, or moved with the keyboard. */
function marked(rect, point) {
  const px = engine.pixels(rect);
  if (mode.step === "color") {
    const p = engine.pixels({ ...point, w: 0, h: 0 });
    mode.det.color = [...engine.ctx.getImageData(p.x, p.y, 1, 1).data.slice(0, 3)];
    return finishAdd();
  }
  if (px.w < 4 || px.h < 4) return hint(t("האזור קטן מדי. סמן מלבן גדול יותר."), true);
  if (mode.step === "region") {
    mode.det.region = rect;
    if (mode.det.type === "template") {
      mode.step = "template";
      return hint(t("עכשיו סמן, צמוד ככל האפשר, פריט אחד לדוגמה. אותו המערכת תספור."));
    }
    if (mode.det.type === "color") {
      mode.step = "color";
      return hint(t("עכשיו לחץ על התמונה בנקודה שבה מופיע הצבע למדידה. במקלדת: החצים מזיזים את הסמן ו-Enter בוחר."));
    }
    return finishAdd();
  }
  if (px.w > MAX_TEMPLATE || px.h > MAX_TEMPLATE) return hint(t`הדוגמה גדולה מדי (עד ${MAX_TEMPLATE} פיקסלים לצד). סמן פריט קטן יותר.`, true);
  mode.det.template = cutTemplate(rect);
  finishAdd();
}

view.addEventListener("pointerdown", (e) => {
  if (!mode) return;
  const p = share(e);
  key = null;
  drag = corner ? { x0: corner.x, y0: corner.y, x1: p.x, y1: p.y } : { x0: p.x, y0: p.y, x1: p.x, y1: p.y };
  view.setPointerCapture(e.pointerId);
});
view.addEventListener("pointermove", (e) => {
  if (!drag || key) return;
  Object.assign(drag, { x1: share(e).x, y1: share(e).y });
  draw();
});
view.addEventListener("pointerup", () => {
  if (!drag || !mode || key) return;
  const rect = dragRect();
  const point = { x: drag.x1, y: drag.y1 };
  const px = engine.pixels(rect);
  // No drag is needed: a click sets one corner, and the next click sets the opposite one.
  if (mode.step !== "color" && !corner && px.w < 4 && px.h < 4) {
    corner = { x: drag.x0, y: drag.y0 };
    return hint(t("פינה אחת נקבעה. לחץ עכשיו בפינה הנגדית."));
  }
  drag = corner = null;
  marked(rect, point);
});

/** Where the keyboard's rectangle starts: mid-picture for an area, inside the area for a sample or a colour point. */
function firstKey() {
  if (mode.step === "region") return { x: 0.25, y: 0.3, w: 0.5, h: 0.4 };
  const r = mode.det.region;
  const w = mode.step === "color" ? 0 : Math.min(0.08, r.w / 2);
  const h = mode.step === "color" ? 0 : Math.min(0.1, r.h / 2);
  return { x: r.x + (r.w - w) / 2, y: r.y + (r.h - h) / 2, w, h };
}
const KEY_STEP = 0.02; // a fiftieth of the picture for each press
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
// The same marking with the keyboard: arrows move the rectangle, Shift with arrows sizes it, Enter accepts it.
view.addEventListener("keydown", (e) => {
  if (!mode) return;
  const arrow = ARROWS[e.key];
  if (!arrow && e.key !== "Enter" && e.key !== " ") return;
  e.preventDefault();
  const fresh = !key;
  key ??= firstKey();
  const between = (n, low, high) => Math.min(high, Math.max(low, n));
  if (arrow && !fresh) {
    const [dx, dy] = arrow.map((n) => n * KEY_STEP);
    if (e.shiftKey && mode.step !== "color") Object.assign(key, { w: between(key.w + dx, KEY_STEP, 1 - key.x), h: between(key.h + dy, KEY_STEP, 1 - key.y) });
    else Object.assign(key, { x: between(key.x + dx, 0, 1 - key.w), y: between(key.y + dy, 0, 1 - key.h) });
  }
  if (arrow || fresh) { // the first press only shows where the rectangle is
    corner = null;
    drag = { x0: key.x, y0: key.y, x1: key.x + key.w, y1: key.y + key.h };
    return draw();
  }
  const rect = { ...key };
  drag = key = null;
  marked(rect, { x: rect.x, y: rect.y });
});
addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || !mode) return;
  mode = drag = null;
  setPicking();
  hint("");
});

// ---------- Detector cards ----------

// Every detector has its own colour; `light` picks how bright (dark behind white text, bright for a frame).
const hue = (det, light = 55) => `hsl(${(parseInt(det.id.split("-")[1], 10) * 67) % 360} 75% ${light}%)`;
/** Sizes inside a sentence ("63×58"), kept in reading order on this right-to-left page. */
const ltrSizes = (text) => text.replace(/\d+×\d+/g, (size) => `\u2066${size}\u2069`);

function slider(det, key, text, min, max, step, show = (v) => v, after = null) {
  const out = el("output", { textContent: show(det[key]) });
  const input = el("input", { type: "range", min, max, step, value: det[key] });
  input.oninput = () => {
    det[key] = Number(input.value);
    out.textContent = show(det[key]);
    retrack(det);
    save();
    after?.();
  };
  return el("label", { className: "slide" }, el("span", { textContent: text }), input, out);
}

/**
 * A detector's rule changed: its count starts again from what is on screen
 * now. A boss that is standing there is not announced a second time for it.
 */
function retrack(det) {
  const type = TYPES[det.type];
  const now = engine.results.get(det.id)?.value;
  if (type.from === undefined || now === undefined) engine.trackers.delete(det.id); // the next stable reading is the new baseline
  else engine.trackers.set(det.id, new Tracker(type.stableFrames, type.key(det, now)));
}

const chip = (tone, name, text) => el("span", { className: `chip ${tone}` }, icon(name, { size: 14 }), el("span", { textContent: text }));
/** A name in the game's own language, kept in one piece inside a line written right to left. */
const ltrName = (text) => `\u2066${text}\u2069`;

function addCard(det) {
  const type = TYPES[det.type];
  const name = el("input", { type: "text", value: det.name, maxLength: 40, ariaLabel: t("שם הגלאי") });
  name.oninput = () => { det.name = name.value; save(); };

  // Deleting takes two clicks: the first one only asks.
  const sure = el("span", { textContent: t("למחוק?"), hidden: true });
  const remove = el("button", { type: "button", className: "small quiet", ariaLabel: t("מחק את הגלאי"), title: t("מחק את הגלאי") }, icon("trash", { size: 16 }), sure);
  let armed = null;
  const disarm = () => {
    clearTimeout(armed);
    armed = null;
    remove.classList.remove("danger");
    sure.hidden = true;
    remove.ariaLabel = t("מחק את הגלאי");
  };
  remove.onclick = () => {
    if (!armed) {
      armed = setTimeout(disarm, 4000);
      remove.classList.add("danger");
      sure.hidden = false;
      remove.ariaLabel = t("לחץ שוב כדי למחוק את הגלאי");
      return;
    }
    disarm();
    engine.removeDetector(det.id);
    cards.delete(det.id);
    card.remove();
    save();
    renderMap();
    refresh();
  };

  const value = el("b", { textContent: "–" });
  const count = el("b", { textContent: "0" });
  const note = el("p", { className: "note warn", hidden: true });
  const info = el("p", { className: "info" });
  const soundBox = el("input", { type: "checkbox", checked: Boolean(det.sound) });
  soundBox.onchange = () => { det.sound = soundBox.checked; save(); };
  const card = el("section", { className: "card det" },
    el("div", { className: "det-head" }, el("i", { className: "swatch-dot" }), name, remove),
    el("span", { className: "kind", textContent: `${type.label}: ${type.about}` }),
    el("div", { className: "numbers" },
      el("div", {}, value, el("span", { textContent: t("עכשיו על המסך") })),
      el("div", { className: "counted" }, count, el("span", { textContent: type.countLabel ?? (type.counts ? t("נוספו מאז ההתחלה") : t("פעמים שעבר את הסף")) }))),
  );
  card.style.setProperty("--c", hue(det));
  const parts = { value, count, note, info };

  if (det.type === "template") {
    if (det.template) {
      const thumb = el("canvas", { width: det.template.w, height: det.template.h, title: t("הדוגמה שסומנה") });
      const img = new ImageData(det.template.w, det.template.h);
      det.template.data.forEach((g, i) => img.data.set([g, g, g, 255], i * 4));
      thumb.getContext("2d").putImageData(img, 0, 0);
      card.append(thumb);
    }
    card.append(slider(det, "threshold", t("דיוק התאמה"), 0.7, 0.99, 0.01, (v) => `${Math.round(v * 100)}%`));
  } else if (det.type === "outlier") {
    // What the watch goes by, as chips.
    parts.facts = el("div", { className: "facts" });
    parts.factsKey = "";
    const fine = el("div", { className: "fold-body" },
      slider(det, "scale", t("תיקון ידני להגדלת המשחק"), 0.5, 3, 0.05, (v) => `×${v}`),
      slider(det, "again", t("אותו בוס שיצא מהפריים וחזר: התראה חדשה רק אחרי"), 0, 30, 1, (v) => (v ? t`${v} דק׳` : t("התראה בכל חזרה"))),
      slider(det, "hold", t("הבוס נחשב על המסך עוד"), 2, 60, 1, (v) => t`${v} שנ׳`));
    for (const [key, text] of [["ignorePlayers", t("להתעלם משחקנים (לפי תג השם שמתחתם)")], ["playerSound", t("צליל כששחקן מגיע או עוזב")]]) {
      const box = el("input", { type: "checkbox", checked: det[key] !== false });
      box.onchange = () => { det[key] = box.checked; save(); };
      fine.append(el("label", { className: "check" }, box, text));
    }
    card.append(parts.facts,
      el("details", { className: "fold" }, el("summary", { textContent: t("כיוונון עדין") }), fine));
  } else {
    if (det.type === "color") {
      card.append(el("span", { className: "swatch", title: t("הצבע שנבחר"), style: `background: rgb(${det.color.join(",")})` }));
      card.append(slider(det, "tolerance", t("טווח צבע"), 5, 120, 1));
    }
    card.append(slider(det, "trigger", t("סף לספירה"), 1, 100, 1, (v) => `${v}%`));
  }
  card.append(el("label", { className: "check" }, soundBox, det.type === "outlier" ? t("נגן את השיר בהתראה") : t("נגן את השיר כשנספר")), info, note);
  cards.set(det.id, parts);
  $("detectors").append(card);
  renderMap(); // the map card follows this detector's settings
  refresh();
}

/** The boss watch's card: who is looked for and who is recognised right now. */
function showOutlier(card, result) {
  const looks = engine.world?.looks ?? {};
  const here = (result.boxes ?? []).filter((b) => b.name).map((b) => b.name);
  const sought = (engine.world?.bosses ?? []).filter((m) => looks[m.id]?.sprites?.length).map((m) => m.name);
  const list = [];
  if (here.length) list.push(["alert", "bell", t`על המסך עכשיו: ${ltrName(here.join(", "))}`]);
  else if (sought.length) list.push(["ok", "eye", t`מחפש לפי התמונה: ${ltrName(sought.join(", "))}`]);
  else if (result.watch === "loading") list.push(["", "download", t("טוען את תמונות הבוס")]);
  else list.push(["warn", "warn", t("אין בוס לחפש לפי תמונה")]);
  for (const m of result.named ?? []) list.push(["", "monster", t`מפלצת רגילה: ${ltrName(`${m.name} ×${m.count}`)}`]);
  if (result.fits === true) list.push(["ok", "check", t("הזיהוי לפי תמונה אומת על המסך הזה")]);
  else if (result.fits === false) list.push(["warn", "warn", t("אף מפלצת לא זוהתה לפי תמונה")]);
  if (result.players) list.push(["player", "user", t`שחקנים על המסך: ${result.players}`]);
  const key = JSON.stringify(list);
  if (key === card.factsKey) return;
  card.factsKey = key;
  card.facts.replaceChildren(...list.map(([tone, name, text]) => chip(tone, name, text)));
}

/** What the user can do when the boss cannot be verified: one line for the boss watch's card, or nothing. */
function advice(result) {
  if (result.fits === false) return t("אף מפלצת לא זוהתה כאן לפי תמונה. אם יש מפלצות על המסך, שתף את חלון המשחק עצמו, בגודלו המקורי, או כוון את תיקון ההגדלה בכיוונון העדין.");
  if (result.why === "art") return t("הצגת התמונות כבויה, ולכן הבוס לא יזוהה. אפשר להפעיל אותה בהגדרות התצוגה.");
  if (result.why !== "picture") return "";
  if (Object.values(engine.world?.looks ?? {}).some((look) => look.state === "failed")) return t("תמונות הבוס לא נטענו מ-maplestory.io. הדף ינסה שוב בעוד חצי דקה.");
  return t("לבוס של המפה אין תמונה במאגר, ולכן אי אפשר לאמת אותו ולא תופעל עליו התראה.");
}

// ---------- Every processed frame ----------

// What the frames drawn on the picture mean. The legend under the picture uses the same colours.
const BOX = { thing: "#a78bfa", regular: "#34d399", counted: "#fb7185", countedTag: "#e11d48", player: "#38bdf8", playerTag: "#0369a1" };

function draw() {
  const W = engine.canvas.width;
  const H = engine.canvas.height;
  if (!W) return;
  if (view.width !== W || view.height !== H) {
    [view.width, view.height] = [W, H];
    view.parentElement.style.setProperty("--ar", (W / H).toFixed(4)); // the picture's own shape: its frame is sized to it, and it is fitted into what room there is
  }
  vctx.drawImage(engine.canvas, 0, 0);
  const line = Math.max(2, Math.round(W / 480));
  vctx.lineWidth = line;
  vctx.font = `500 ${line * 7}px Rubik, "Segoe UI", sans-serif`;
  vctx.textBaseline = "bottom";
  vctx.direction = "ltr";
  vctx.textAlign = "left";
  const tag = (text, x, y, color) => { // a small label on top of a frame
    const top = y > line * 9 ? y - line * 9 : y;
    vctx.fillStyle = color;
    vctx.fillRect(x - line / 2, top, vctx.measureText(text).width + line * 4, line * 9);
    vctx.fillStyle = "#fff";
    vctx.fillText(text, x + line * 1.5, top + line * 8);
  };

  for (const det of engine.detectors) {
    const result = engine.results.get(det.id);
    const r = engine.pixels(det.region);
    const sizes = det.type === "outlier";
    vctx.strokeStyle = hue(det, 60);
    vctx.fillStyle = hue(det, 26); // dark enough for the white letters, whatever the colour
    vctx.setLineDash([]);
    vctx.strokeRect(r.x, r.y, r.w, r.h);
    const label = `${det.name}: ${result ? result.value + TYPES[det.type].unit : ""}`;
    const y = r.y > line * 9 ? r.y : r.y + r.h + line * 9;
    vctx.fillRect(r.x - line / 2, y - line * 9, vctx.measureText(label).width + line * 4, line * 9);
    vctx.strokeStyle = hue(det, 60);
    vctx.fillStyle = "#fff";
    vctx.fillText(label, r.x + line * 1.5, y - line);
    vctx.lineWidth = Math.max(1, line / 2);
    if (sizes) vctx.strokeStyle = BOX.thing;
    for (const b of result?.marks ?? []) vctx.strokeRect(r.x + b.x, r.y + b.y, b.w, b.h); // things that move, not recognised
    vctx.strokeStyle = BOX.regular;
    for (const b of result?.mobs ?? []) vctx.strokeRect(r.x + b.x, r.y + b.y, b.w, b.h); // regular monsters, recognised by their pictures
    vctx.lineWidth = sizes ? line * 1.5 : line;
    vctx.strokeStyle = sizes ? BOX.counted : "#fff";
    for (const b of result?.boxes ?? []) vctx.strokeRect(r.x + b.x, r.y + b.y, b.w, b.h); // what is counted
    vctx.lineWidth = line;
    vctx.strokeStyle = BOX.player;
    vctx.setLineDash([line * 2, line * 2]);
    for (const b of result?.playerBoxes ?? []) vctx.strokeRect(r.x + b.x, r.y + b.y, b.w, b.h); // players: ignored
    vctx.setLineDash([]);
    if (sizes) {
      for (const b of result?.boxes ?? []) tag(b.name, r.x + b.x, r.y + b.y, BOX.countedTag);
      for (const [i, b] of (result?.playerBoxes ?? []).entries()) tag(players.nameOf(det, result.tags[i]) || t("שחקן"), r.x + b.x, r.y + b.y, BOX.playerTag);
    }
  }
  vctx.lineWidth = line;
  vctx.strokeStyle = "#fff";
  vctx.setLineDash([line * 3, line * 2]);
  if (mode && mode.step !== "region") {
    const r = engine.pixels(mode.det.region);
    vctx.strokeRect(r.x, r.y, r.w, r.h);
  }
  if (drag) {
    const r = engine.pixels(dragRect());
    vctx.fillStyle = "rgba(139, 92, 246, .22)";
    vctx.fillRect(r.x, r.y, r.w, r.h);
    vctx.strokeRect(r.x, r.y, r.w, r.h);
    if (key && mode?.step === "color") { // a point chosen with the keyboard: a cross shows where it is
      vctx.setLineDash([]);
      vctx.beginPath();
      vctx.moveTo(r.x - line * 6, r.y);
      vctx.lineTo(r.x + line * 6, r.y);
      vctx.moveTo(r.x, r.y - line * 6);
      vctx.lineTo(r.x, r.y + line * 6);
      vctx.stroke();
    }
  }
  vctx.setLineDash([]);
}

engine.addEventListener("frame", (e) => {
  const { width, height, ms, gap } = e.detail;
  for (const det of engine.detectors) {
    const card = cards.get(det.id);
    const result = engine.results.get(det.id);
    if (!card || !result) continue;
    card.value.textContent = result.value + TYPES[det.type].unit;
    card.count.textContent = engine.trackers.get(det.id)?.count ?? 0;
    card.info.textContent = ltrSizes(result.info ?? "") + (result.players === undefined ? "" : t` · שחקנים על המסך: ${result.players}`);
    if (det.type === "outlier") showOutlier(card, result);
    if (result.tags) players.check(det, result, Date.now());
    const stale = det.template?.frameWidth && det.template.frameWidth !== width;
    const tip = stale ? t("גודל המסך המשותף השתנה מאז שסומנה הדוגמה. מחק את הגלאי וסמן מחדש.") : det.type === "outlier" ? advice(result) : "";
    if (card.note.hidden === Boolean(tip)) card.note.hidden = !tip;
    if (tip && card.note.textContent !== tip) card.note.textContent = tip;
  }
  fitLooks();
  const rate = gap ? (1000 / gap).toFixed(1) : "–";
  $("stats").textContent = t`${dims(width, height)} · ${rate} בדיקות בשנייה · ${ms.toFixed(1)} אלפיות שנייה לבדיקה`;
  refresh();
  if (!document.hidden) draw();
});

// ---------- Other players: a ping when one arrives, a puff when one leaves ----------

let audio = null;
const sounds = () => (audio ??= new (window.AudioContext ?? window.webkitAudioContext)());
addEventListener("pointerdown", () => { try { sounds().resume(); } catch { /* no audio here */ } }, { capture: true });

function ping() {
  const ctx = sounds(), t = ctx.currentTime;
  const osc = ctx.createOscillator(), gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(880, t);
  osc.frequency.exponentialRampToValueAtTime(1320, t + 0.08);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(0.35, t + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 0.5);
}

function puff() {
  const ctx = sounds(), t = ctx.currentTime;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 0.35, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), gain = ctx.createGain();
  src.buffer = buffer;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(1400, t);
  filter.frequency.exponentialRampToValueAtTime(200, t + 0.3);
  gain.gain.value = 0.5;
  src.connect(filter).connect(gain).connect(ctx.destination);
  src.start(t);
}

/** The players log: who came, who left, and their names. */
const players = new PlayersDesk({ engine, kept, heard(came, det) {
  if (det.playerSound !== false) try { (came ? ping : puff)(); } catch { /* no audio here */ }
} });

// ---------- The current map and its monsters ----------

const mapData = new MapData({
  fetchJson: async (url) => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(t`${res.status} מהשרת של נתוני המפות`);
    return res.json();
  },
  store: kept,
  atlas: document.documentElement.dataset.atlas || null, // this site's own snapshot of the game data
});
const watcher = new MapWatcher(engine, mapData);
let atlas = null; // the snapshot, once it has loaded

/** The boss card: the live panel, the window on top of the game, the fight and the boss log. */
const desk = new BossDesk({ engine, kept, get map() { return mapInfo; }, get demo() { return demo; }, get scale() { return lookScale; }, get art() { return viewSettings.art !== false; } });

function mapStatus(text, warn = false) {
  $("mapStatus").textContent = text;
  $("mapStatus").classList.toggle("warn", warn);
}

/** The boss watch whose settings the page follows: the first one. */
const firstWatch = () => engine.detectors.find((d) => d.type === "outlier");

/** What the game's last update did to the current map, if anything. */
function mapTags() {
  const c = atlas?.changes;
  if (!c || !mapInfo || atlas.version !== mapInfo.version) return [];
  const has = (list) => list.some((m) => m.id === mapInfo.id);
  return [
    has(c.newMaps) ? chip("ok", "spark", t("מפה חדשה בעדכון האחרון של המשחק")) : null,
    has(c.changedSpawns) ? chip("", "spark", t("המפלצות כאן השתנו בעדכון האחרון של המשחק")) : null,
  ].filter(Boolean);
}

let chartRoom = 0; // the width the line-up was last drawn for
/** Draws the map card: emblem and name, the boss, the to-scale line-up, the list of monsters. */
function renderMap() {
  const only = (node) => (node ? [node] : []);
  $("mapHead").replaceChildren(mapHead(mapInfo));
  $("mapHead").closest(".card").style.setProperty("--town", townOf(mapInfo?.mark)?.color ?? "transparent"); // the card takes a touch of the town's colour
  $("mapTags").replaceChildren(...mapTags());
  $("mapBoss").replaceChildren(...only(mapInfo && bossBlock(mapShown, { off: bossOff, toggle: toggleBoss })));
  chartRoom = $("mapChart").clientWidth;
  $("mapChart").replaceChildren(...only(mapInfo && chart(mapShown, chartRoom ? Math.max(140, chartRoom - 36) : undefined))); // drawn to fit the card, whatever its width
  $("mobs").replaceChildren(...(mapInfo ? roster(mapShown, bossOff) : []));
  $("mobsFold").hidden = !mapInfo?.mobs.length;
  $("mobCount").textContent = mapInfo ? `(${mapInfo.mobs.length})` : "";
}
let mapTimer = null;
const mapSoon = () => { clearTimeout(mapTimer); mapTimer = setTimeout(renderMap, 200); }; // while a slider is dragged
// The line-up is drawn for the card's width: when the width changes (a rotated phone, a resized window), it is drawn again.
new ResizeObserver(() => { if (mapInfo && Math.abs($("mapChart").clientWidth - chartRoom) > 8) mapSoon(); }).observe($("mapChart"));

watcher.addEventListener("status", (e) => {
  mapWarn = Boolean(e.detail.warn) && !watcher.current;
  mapStatus(e.detail.text, e.detail.warn);
  refresh();
});
// The monsters' pictures, as the boss watch searches for them (see looks.js).
const looks = new Looks();
let lookScale = 1; // the size the pictures are prepared at: how big the game is in the frames that are read
let foundSize = null; // { scale, base }: the size the boss watch found the game to have, as long as what it was found with (`base`) stays
let lookRetry = null;
let lookTimer = null;

/**
 * Gets the pictures of the current map's monsters ready: the bosses to verify,
 * the regular ones to recognise. Nothing is asked of the picture service
 * while pictures are switched off in the display settings. A demo screen that
 * is drawn with its own figures brings their pictures along.
 */
function loadLooks() {
  clearTimeout(lookRetry);
  const world = engine.world;
  if (!world || !mapInfo) return;
  const own = demo?.looks ?? null;
  const source = own ? "demo" : "service";
  if (world.lookScale !== lookScale || world.lookSource !== source || !world.looks) Object.assign(world, { lookScale, lookSource: source, looks: {} });
  world.looksOff = !own && viewSettings.art === false;
  if (world.looksOff) return void (world.looks = {});
  if (own) return void (world.looks = Object.fromEntries([...world.bosses, ...world.mobs].map((m) => [m.id, own[m.id] ?? { state: "none", sprites: [] }])));
  const artOf = new Map(mapInfo.mobs.map((m) => [m.id, m.art]));
  let failed = false, thin = false;
  const jobs = [...world.bosses.map((m) => [m, 16]), ...world.mobs.map((m) => [m, 8])].map(([mob, most]) => {
    const have = world.looks[mob.id];
    if (have?.state === "ready" && !have.missing) return null;
    const art = artOf.get(mob.id);
    // Pictures that are there but not complete stay in use while the rest is asked for again.
    if (have?.state !== "ready") world.looks[mob.id] = { state: Number.isInteger(art) ? "loading" : "none", sprites: [] };
    if (!Number.isInteger(art)) return null;
    return looks.load(art, { scale: lookScale, most }).then((look) => {
      if (engine.world !== world || world.lookScale !== lookScale) return; // another map, or another size, by now
      failed ||= look.state === "failed";
      thin ||= look.missing > 0;
      if (look.state === "failed" && world.looks[mob.id]?.state === "ready") return; // better the incomplete pictures than none
      world.looks[mob.id] = look;
    });
  }).filter(Boolean);
  Promise.all(jobs).then(() => {
    if (engine.world !== world) return;
    // The picture service did not answer: ask again in half a minute. It answered, but not with every
    // frame: ask again too, less and less often (the service is someone else's), up to every ten minutes.
    world.lookTries = thin && !failed ? (world.lookTries ?? 0) + 1 : 0;
    if (failed || thin) lookRetry = setTimeout(loadLooks, failed ? 30000 : Math.min(600000, 30000 * 2 ** (world.lookTries - 1)));
    refresh();
  });
}

/**
 * Keeps the pictures at the size the game has in the frames: a wide picture is
 * read scaled down, the user may correct by hand, and when the pictures do not
 * fit, the boss watch finds out the size itself (see seekSize).
 */
function fitLooks() {
  const base = Math.round((firstWatch()?.scale ?? 1) * (engine.frameScale ?? 1) * 100) / 100;
  for (const result of engine.results.values()) if (result.wantScale) foundSize = { scale: result.wantScale, base };
  if (foundSize && foundSize.base !== base) foundSize = null;
  const wanted = () => foundSize?.scale ?? Math.round((firstWatch()?.scale ?? 1) * (engine.frameScale ?? 1) * 100) / 100;
  if (lookTimer || wanted() === lookScale) return;
  lookTimer = setTimeout(() => { // not for every step of a slider that is being dragged
    lookTimer = null;
    if (wanted() === lookScale) return;
    lookScale = wanted();
    loadLooks();
  }, 600);
}

/** Tells the detectors what is known about the current map, and says it in words. */
function applyMap() {
  const info = mapInfo;
  const world = (engine.world = worldOf(info, bossOff) ?? { ref: null, refName: "", mapId: info.id, mobs: [], bosses: [], muted: [] }); // a map with no monster to measure is still a known map
  mapShown = world.ref ? { ...info, ref: { ...world.ref, name: world.refName } } : info;
  loadLooks();
  const sought = world.bosses.map((m) => m.name).join(", ");
  mapStatus((info.same > 1 ? t`יש ${info.same} מפות בשם הזה. ` : "")
    + (sought ? t`הבוס של המפה: ${ltrName(sought)}. ההתראה מופעלת כשהוא מזוהה על המסך לפי התמונה שלו.`
      : world.muted.length ? t`ההתראה כבויה, לפי בחירתך: ${ltrName(world.muted.join(", "))}.`
      : info.mobs.length ? t("אין בוס במפה הזאת לפי נתוני המשחק, ולכן לא תופעל כאן התראה.")
      : t("אין מפלצות במפה הזאת לפי נתוני המשחק.")));
}

/** The tick box on the boss card. */
function toggleBoss(boss, on) {
  if (on) bossOff.delete(boss.id); else bossOff.add(boss.id);
  kept.set("bossOff", [...bossOff]);
  applyMap();
  renderMap();
  $("mapBoss").querySelector(`input[data-boss="${boss.id}"]`)?.focus(); // the card was drawn again: the keyboard stays on the box
}

watcher.addEventListener("map", (e) => {
  const info = e.detail;
  mapInfo = info;
  mapWarn = false;
  mapName = [info.street, info.name].filter(Boolean).join(" · ");
  applyMap();
  creditVersion.textContent = creditDate(info.version);
  renderMap();
  desk.mapChanged();
  addRow($("log"), logRow("map", t`מפה: ${mapName}`, { mark: info.mark }));
  refresh();
});
$("mapAuto").onchange = (e) => {
  watcher.auto = e.target.checked;
  if (watcher.auto) { watcher.clear(); mapStatus(t("מחפש את שם המפה על המסך…")); }
  mapWarn = false;
  refresh();
};
$("mapPick").onsubmit = (e) => {
  e.preventDefault();
  const text = $("mapName").value.trim();
  if (!text) return;
  watcher.auto = $("mapAuto").checked = false; // a hand-picked map stays until auto is switched back on
  watcher.pick(text);
};

// Where the data comes from, how fresh it is, and what the game's last update changed.
const creditDate = (version) => (dataDate(version) ? t`, עדכון ${dataDate(version)}.` : "");
const creditVersion = el("span");
$("credit").append(t("נתוני מפות ומפלצות של Classic World: "), el("a", { href: CREDIT.url, textContent: CREDIT.name, target: "_blank", rel: "noopener" }), creditVersion);
$("artCredit").append(t("תמונות המפלצות מוצגות ישירות מ-"), el("a", { href: ART_CREDIT.url, textContent: ART_CREDIT.name, target: "_blank", rel: "noopener" }), t(". למפלצת בלי תמונה שם מוצגת דמות מצוירת."));

const newsDot = el("i", { className: "new-dot", hidden: true, title: t("עוד לא נקרא") });
const newsButton = el("button", { type: "button", className: "small quiet" }, icon("spark", { size: 15 }), el("span", { textContent: t("מה חדש במשחק") }), newsDot);
newsButton.onclick = () => {
  drawNews($("newsBody"), atlas);
  $("newsDialog").showModal();
  viewSettings.news = atlas?.version ?? "";
  keepView();
  newsDot.hidden = true;
};
const dataText = el("span");
$("dataLine").append(dataText, newsButton);

mapData.snapshot().then((snap) => {
  atlas = snap;
  if (!snap) { // no game data: the room kept for its two controls is given back
    $("dataLine").hidden = $("bossOpen").hidden = true;
    return;
  }
  creditVersion.textContent ||= creditDate(snap.version);
  // The names offered while typing a map by hand come from the snapshot.
  const names = [...new Set(snap.maps.map((m) => m.name))].sort((a, b) => a.localeCompare(b));
  $("mapList").replaceChildren(...names.map((value) => el("option", { value })));
  const line = newsLine(snap);
  dataText.textContent = t`נתוני המשחק: עדכון ${dataDate(snap.version)}${line ? ` · ${line}` : ""}`;
  newsDot.hidden = !snap.changes || viewSettings.news === snap.version;
  $("dataLine").classList.remove("waiting");
  renderMap();
  // The game's bosses, to pick a boss map with one click. Read from the data, so new ones appear by themselves.
  const bosses = bossMaps(snap);
  $("bossList").replaceChildren(...bossCards(bosses, (map) => {
    $("bossDialog").close();
    watcher.auto = $("mapAuto").checked = false; // a hand-picked map stays until auto is switched back on
    watcher.set({ id: map.id, name: map.name, street: map.street }, snap.maps.filter((m) => m.name === map.name).length);
  }));
  $("bossOpen").hidden = !bosses.length;
  $("bossOpen").classList.remove("waiting");
});
$("townList").replaceChildren(...Object.entries(TOWNS).map(([mark, town]) => el("li", {}, emblem(mark, 26), el("span", { textContent: town.name, dir: "ltr", lang: "en" }))));

// ---------- Telling friends (Discord) ----------

let mapName = "";
const notifier = new Notifier(
  (url, body, file) => {
    if (!file) return fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const form = new FormData(); // Discord's way to attach a file to a webhook message
    form.append("payload_json", JSON.stringify(body));
    form.append("files[0]", file.blob, file.name);
    return fetch(url, { method: "POST", body: form });
  },
  kept.get("notify") ?? {},
);
const WHY = { sent: t("ההודעה נשלחה."), off: t("השליחה כבויה."), "no-address": t("הכתובת אינה כתובת webhook של Discord."), quiet: t("לא נשלח: עוד לא עבר זמן השקט מההודעה הקודמת.") };

function hookSummary() {
  const s = notifier.settings;
  $("hookSummary").textContent = !s.url ? t("לא הוגדר.") : !validWebhook(s.url) ? t("הכתובת אינה תקינה.") : s.on ? t`פעיל${s.shots ? t(", עם צילומי המסך") : ""}.` : t("מוגדר, כבוי.");
}

function notifyStatus(result) {
  const failed = result.startsWith("failed");
  $("notifyStatus").textContent = failed ? t`השליחה נכשלה (${result.slice(8)}). בדוק שהכתובת עדיין קיימת.` : WHY[result];
  $("notifyStatus").classList.toggle("warn", failed || result === "no-address");
}

function announce(c, boss = "") {
  const event = { name: c.name, boss, map: mapName, channel: desk.where(), count: engine.trackers.get(c.id)?.count ?? c.added, time: c.time }; // boss: who was found by picture, when the alert is about one
  dispatchEvent(new CustomEvent("bossim:count", { detail: event })); // for anything else that wants to react
  const det = engine.detectors.find((d) => d.id === c.id);
  if (det?.notify === false || !notifier.settings.url) return;
  // The demo screen is for trying things out: friends are not told, unless that was asked for.
  if (demo && !notifier.settings.demo) return banner.fact("hook", "chat", t("מסך הדגמה: לא נשלחת הודעה ל-Discord"));
  notifier.send(event).then((result) => {
    notifyStatus(result);
    if (result === "sent") banner.fact("hook", "chat", t("נשלחה הודעה ל-Discord"), "ok");
    else if (result === "quiet") banner.fact("hook", "chat", t("Discord: עוד בזמן השקט, לא נשלחה הודעה"));
    else if (result !== "off") banner.fact("hook", "warn", t("ההודעה ל-Discord לא נשלחה"), "warn");
  });
}

{
  const s = notifier.settings;
  const keep = () => { kept.set("notify", s); hookSummary(); };
  hookSummary();
  $("hookUrl").value = s.url;
  $("hookText").value = s.text;
  $("hookOn").checked = s.on;
  $("hookHere").checked = s.here;
  $("hookShots").checked = s.shots;
  $("hookShots").onchange = (e) => { s.shots = e.target.checked; keep(); };
  $("hookDemo").checked = Boolean(s.demo);
  $("hookDemo").onchange = (e) => { s.demo = e.target.checked; keep(); };
  $("hookQuiet").value = s.quiet;
  $("hookUrl").onchange = (e) => {
    s.url = e.target.value.trim();
    keep();
    if (s.url && !validWebhook(s.url)) return notifyStatus("no-address");
    $("notifyStatus").classList.remove("warn");
    $("notifyStatus").textContent = s.url ? t("הכתובת נשמרה בדפדפן הזה בלבד.") : "";
  };
  $("hookText").onchange = (e) => { s.text = e.target.value || NOTIFY.text; keep(); };
  $("hookOn").onchange = (e) => { s.on = e.target.checked; keep(); };
  $("hookHere").onchange = (e) => { s.here = e.target.checked; keep(); };
  $("hookQuiet").onchange = (e) => { s.quiet = Math.max(0, Number(e.target.value) || 0); keep(); };
  $("hookTest").onclick = () => notifier
    .send({ name: t("בדיקה"), boss: engine.world?.bosses[0]?.name ?? t("בוס לדוגמה"), map: mapName, channel: desk.where(), count: 0, time: new Date().toISOString() }, { force: true })
    .then(notifyStatus);
}

// ---------- Screenshots around an alert ----------

const plan = new ShotPlan(kept.get("shots") ?? {});
const shots = { dir: null, granted: false, saved: 0, last: "" };

function shotSummary() {
  const s = plan.settings;
  const folderOk = s.where === "folder" && shots.dir && shots.granted;
  const where = s.where === "log" ? t("ביומן האירועים בלבד")
    : s.where === "downloads" ? t("לתיקיית ההורדות")
    : folderOk ? t`לתיקייה "${shots.dir.name}"`
    : shots.dir ? t`התיקייה "${shots.dir.name}" מחכה לאישור גישה` : t("עוד לא נבחרה תיקייה");
  $("shotSummary").textContent = s.on ? t`כל ${s.every} שנ׳ למשך ${s.duration} שנ׳, ${where}.${shots.saved ? t` צולמו ${shots.saved}.` : ""}` : t("כבוי.");
  $("shotSummary").classList.toggle("warn", s.on && s.where === "folder" && !folderOk);
  $("shotWhere").textContent = s.where === "log" ? t("הצילומים מופיעים ביומן האירועים ונמחקים כשהדף נסגר. לחיצה על צילום פותחת אותו בגודל מלא.")
    : s.where === "downloads" ? t("כל צילום יורד כקובץ לתיקיית ההורדות. Chrome עשוי לבקש אישור להורדת כמה קבצים.")
    : folderOk ? t`כל צילום נשמר כקובץ בתיקייה "${shots.dir.name}".`
    : shots.dir ? t`נבחרה התיקייה "${shots.dir.name}", אבל הדפדפן מבקש לאשר שוב את הגישה אליה. עד אז הצילומים נשמרים רק ביומן.`
    : t("עוד לא נבחרה תיקייה. עד שתבחר, הצילומים נשמרים רק ביומן.");
  for (const radio of document.querySelectorAll("[name=shotWhereOpt]")) radio.checked = radio.value === s.where;
  $("shotPick").hidden = !window.showDirectoryPicker || s.where !== "folder"; // folder picking: Chrome and Edge on a computer
  $("shotGrant").hidden = s.where !== "folder" || !shots.dir || shots.granted;
}

async function useDir(dir, ask) {
  shots.dir = dir;
  shots.granted = false;
  if (dir) {
    const mode = { mode: "readwrite" };
    let state = await dir.queryPermission(mode);
    if (state !== "granted" && ask) state = await dir.requestPermission(mode);
    shots.granted = state === "granted";
  }
  shotSummary();
}

const logShots = []; // object URLs of the pictures shown in the log, oldest first

/** Shows the picture in the event log. It lives only as long as the page. */
function logShot(blob, name, note) {
  const url = URL.createObjectURL(blob);
  logShots.push(url);
  if (logShots.length > 60) URL.revokeObjectURL(logShots.shift());
  addRow($("log"), logRow("shot", note, { thumb: { url, name, w: engine.canvas.width, h: engine.canvas.height }, file: name }));
}

const fileName = (name) => `\u2066${name}\u2069`; // an English file name inside a Hebrew sentence, kept in order

/** Keeps the picture where the settings say. Returns a short note about where it went. */
async function saveShot(blob, name) {
  const where = plan.settings.where;
  if (where === "folder" && shots.dir && shots.granted) {
    try {
      const file = await shots.dir.getFileHandle(name, { create: true });
      const out = await file.createWritable();
      await out.write(blob);
      await out.close();
      return t("צילום נשמר בתיקייה");
    } catch (err) {
      shots.granted = false; // the folder was moved, or access was taken back
      console.error(err);
    }
  }
  if (where === "downloads") {
    const link = el("a", { href: URL.createObjectURL(blob), download: name });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    return t("צילום ירד לתיקיית ההורדות");
  }
  return where === "log" ? t("צילום ביומן בלבד") : t("צילום ביומן בלבד (אין גישה לתיקייה)");
}

/** Saves the newest frame of the shared screen as a picture file. */
/**
 * The shared picture, for a screenshot. The first picture of an alert also
 * shows what was taken for the boss, framed, and how it was found and how
 * well it fit: so an alert that was wrong can be told from the picture.
 */
function withBoss(alert) {
  const boxes = !alert ? [] : engine.detectors.flatMap((d) => {
    const r = engine.pixels(d.region);
    return (engine.results.get(d.id)?.boxes ?? []).filter((b) => b.how).map((b) => ({ ...b, x: b.x + r.x, y: b.y + r.y }));
  });
  if (!boxes.length) return engine.canvas;
  const copy = Object.assign(document.createElement("canvas"), { width: engine.canvas.width, height: engine.canvas.height }), g = copy.getContext("2d");
  g.drawImage(engine.canvas, 0, 0);
  g.lineWidth = 3; g.strokeStyle = "#ff3355"; g.font = "bold 15px Arial"; g.textBaseline = "bottom";
  for (const b of boxes) {
    g.strokeRect(b.x - 2, b.y - 2, b.w + 4, b.h + 4);
    const text = `${b.name} · ${b.how} · ${b.score.toFixed(2)}`, wide = g.measureText(text).width + 8;
    const x = Math.max(0, Math.min(b.x - 2, copy.width - wide)), y = Math.max(18, b.y - 4); // all of it inside the picture
    g.fillStyle = "#000a"; g.fillRect(x, y - 17, wide, 18);
    g.fillStyle = "#fff"; g.fillText(text, x + 4, y);
  }
  return copy;
}

async function takeShot(index) {
  if (!engine.canvas.width) return ($("shotStatus").textContent = t("אין עדיין תמונה לצלם. שתף מסך קודם."));
  const format = plan.settings.format === "png" ? "png" : "jpeg";
  // Encoded on the spot: canvas.toBlob waits for the browser to be idle, which
  // takes seconds while the tab is behind the game, and the picture would be late.
  const taken = new Date();
  const bytes = unpack(withBoss(index === 1).toDataURL(`image/${format}`, 0.9).split(",")[1]);
  const blob = new Blob([bytes], { type: `image/${format}` });
  const name = shotName(taken, mapName, index, format);
  shots.last = await saveShot(blob, name);
  logShot(blob, name, shots.last);
  if (index > 0) banner.fact("shots", "camera", t`צילומי מסך: ${index} עד עכשיו`);
  if (index > 0 && notifier.settings.url && !(demo && !notifier.settings.demo)) { // a picture of an alert series, not the test button; the demo screen tells no one
    const place = [mapName || t("מפה לא מזוהה"), desk.where()].filter(Boolean).join(" · ");
  const caption = t`📷 ${place} · ${taken.toLocaleTimeString(locale)} · צילום ${index}`;
    notifier.sendShot({ blob, name }, caption).then((result) => { if (result !== "off") notifyStatus(result); });
  }
  shots.saved += 1;
  $("shotStatus").textContent = `${shots.last}: ${fileName(name)}`;
  shotSummary();
}

// Frames keep arriving while the tab is behind the game, timers do not: so the frames drive the series.
engine.addEventListener("frame", () => { if (plan.due(Date.now())) takeShot(plan.index).catch(console.error); });

{
  const s = plan.settings;
  const keep = () => { kept.set("shots", s); shotSummary(); };
  $("shotOn").checked = s.on;
  $("shotEvery").value = s.every;
  $("shotDuration").value = s.duration;
  $("shotFormat").value = s.format;
  $("shotOn").onchange = (e) => { s.on = e.target.checked; keep(); };
  $("shotEvery").onchange = (e) => { s.every = Math.max(1, Number(e.target.value) || 5); e.target.value = s.every; keep(); };
  $("shotDuration").onchange = (e) => { s.duration = Math.max(0, Number(e.target.value) || 0); e.target.value = s.duration; keep(); };
  $("shotFormat").onchange = (e) => { s.format = e.target.value; keep(); };
  for (const radio of document.querySelectorAll("[name=shotWhereOpt]")) {
    radio.disabled = radio.value === "folder" && !window.showDirectoryPicker;
    radio.onchange = () => { s.where = radio.value; keep(); };
  }
  $("shotPick").onclick = async () => {
    try {
      const dir = await window.showDirectoryPicker({ id: "screen-vision-shots", mode: "readwrite" });
      await idb("readwrite", (store) => store.put(dir, "shotDir")).catch(() => {});
      await useDir(dir, true);
      s.where = "folder";
      keep();
    } catch (err) {
      if (err.name !== "AbortError") $("shotStatus").textContent = t`לא ניתן לבחור תיקייה: ${err.message}`;
    }
  };
  $("shotGrant").onclick = () => useDir(shots.dir, true).catch(console.error);
  $("shotNow").onclick = () => takeShot(0).catch(console.error);
  shotSummary();
}

for (const [button, dialog] of [["shotOpen", "shotDialog"], ["hookOpen", "hookDialog"], ["viewOpen", "viewDialog"], ["bossOpen", "bossDialog"], [null, "newsDialog"]]) {
  if (button) $(button).onclick = () => $(dialog).showModal();
  // Closes on the X, and on a click outside the box (the darkened page), not on the box's own margins.
  $(dialog).addEventListener("click", (e) => {
    const box = $(dialog).getBoundingClientRect();
    const outside = e.target === $(dialog) && (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom);
    if (outside || e.target.closest("[data-close]")) $(dialog).close();
  });
}

// ---------- How the page looks ----------

// The header's height, however many rows it takes: what is fitted into the window knows the room it takes. And the room
// its buttons take (--cover-end): while the header is one row, the alert banner lies over the rest of it, the name and
// the status line, so that nothing on the page moves when an alert comes and the buttons stay in reach.
{
  const top = document.querySelector("header.top"), buttons = top.querySelector(".actions"), root = document.documentElement;
  const measure = () => {
    const rows = buttons.offsetTop > $("status").offsetTop + 8; // the buttons dropped to a row of their own
    root.style.setProperty("--top-h", `${top.offsetHeight}px`);
    root.style.setProperty("--cover-end", `${Math.round(buttons.offsetWidth + parseFloat(getComputedStyle(top).paddingInlineEnd) + 9)}px`);
    root.dataset.top = rows ? "rows" : "row";
  };
  const watch = new ResizeObserver(measure);
  watch.observe(top); watch.observe(buttons);
}
// The line that offers the page's other language stands over the header, when it shows: the first screen is that much shorter.
const lead = document.querySelector(".lang-hint");
if (lead) new ResizeObserver(() => document.documentElement.style.setProperty("--lead-h", `${lead.offsetHeight}px`)).observe(lead);

$("theme").value = viewSettings.theme;
$("theme").onchange = (e) => { viewSettings.theme = e.target.value; applyTheme(viewSettings.theme); keepView(); };
$("fps").value = String(engine.fps);
$("fps").onchange = (e) => { engine.fps = viewSettings.fps = Number(e.target.value); keepView(); };
$("artOn").checked = viewSettings.art !== false;
$("artOn").onchange = (e) => { viewSettings.art = e.target.checked; showPictures(viewSettings.art); keepView(); renderMap(); loadLooks(); }; // without pictures the boss cannot be verified
const showMood = () => document.documentElement.classList.toggle("plain", viewSettings.mood === false);
showMood();
$("moodOn").checked = viewSettings.mood !== false;
$("moodOn").onchange = (e) => { viewSettings.mood = e.target.checked; showMood(); keepView(); };
const scene = new Scene($("scene"), { calm, shown: () => !$("empty").hidden && viewSettings.mood !== false && $("scene").querySelector(".foe").offsetParent !== null });
$("guideMode").value = viewSettings.guide;
$("guideMode").onchange = (e) => { viewSettings.guide = e.target.value; keepView(); refresh(); };
$("guideToggle").onclick = () => {
  const on = ["watching", "alert"].includes(stage(facts())) ? "on" : "auto"; // "auto" already shows it before the watch is on
  viewSettings.guide = want.guide ? "off" : on;
  $("guideMode").value = viewSettings.guide;
  keepView();
  refresh();
};

// ---------- Log ----------

/** An alert: the banner goes up, with what is being done about it. `seen`: the bosses that were found. */
function raise(c, seen) {
  const hasSong = c.sound && (yt ? yt.ready : Boolean(song.src));
  const boss = mapInfo?.mobs.find((m) => m.id === seen[0]?.id) ?? null;
  banner.show({ map: mapInfo?.name ?? "", mark: mapInfo?.mark, time: Date.now(), boss, song: hasSong, channel: desk.where() });
  const s = plan.settings;
  if (s.on) banner.fact("shots", "camera", t`מצלם כל ${s.every} שנ׳ למשך ${s.duration} שנ׳`);
  refresh();
}

engine.addEventListener("change", (e) => {
  const c = e.detail;
  const unit = TYPES[c.type].unit;
  const watch = c.type === "outlier";
  const seen = watch ? engine.results.get(c.id)?.bosses ?? [] : [];
  const who = seen.map((b) => b.name).join(", ");
  if (watch && c.added && seen.length && desk.returned(seen, Date.now())) { // the same boss walked out of the picture and back: no new alert
    const tracker = engine.trackers.get(c.id);
    if (tracker) tracker.count -= c.added;
    Object.assign(c, { added: 0, back: true });
    desk.arrived(seen, Date.now(), true);
    addRow($("log"), logRow("note", `${c.name}: ${t`הבוס חזר לפריים, בלי התראה נוספת: ${ltrName(who)}`}`, { time: new Date(c.time).getTime() }));
    return;
  }
  const what = watch
    ? (c.added ? t`הבוס הופיע, מאומת לפי התמונה: ${ltrName(who)}`
      : c.to ? t`על המסך עכשיו: ${c.to}` : t("הבוס כבר לא על המסך"))
    : TYPES[c.type].counts ? t`מ-${c.from} ל-${c.to}` : c.to ? t`עלה מעל הסף (${c.value}${unit})` : t`ירד מתחת לסף (${c.value}${unit})`;
  const where = c.added && watch ? desk.where() : "";
  addRow($("log"), logRow(c.added ? (watch ? "alert" : "count") : "note", `${c.name}: ${what}${where ? ` · ${ltrName(where)}` : ""}${c.added && !who ? t` · נספרו \u2066+${c.added}\u2069` : ""}`, { time: new Date(c.time).getTime() }));
  if (c.added && watch) raise(c, seen);
  if (c.added && seen.length) desk.arrived(seen, Date.now());
  if (c.added && c.sound) { playSong(); songUntil = Date.now() + MIN_PLAY * 1000; }
  if (c.added) announce(c, who);
  if (c.added) plan.trigger(Date.now());
});

// ---------- The alert song (a file from this computer; it never leaves it) ----------

const song = $("song");
const idb = (mode, work) => new Promise((resolve, reject) => {
  const open = indexedDB.open("screen-vision", 1);
  open.onupgradeneeded = () => open.result.createObjectStore("files");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const request = work(open.result.transaction("files", mode).objectStore("files"));
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  };
});

// The song is either a file (played by the <audio> element) or a YouTube
// video (played by YouTube's own embedded player, shown under the song row).
let yt = null; // { id, player, ready }

function songReady(name) {
  $("songName").textContent = name;
  $("songTest").disabled = $("songStop").disabled = false;
}

function setSong(file, name) {
  dropYoutube();
  if (song.src) URL.revokeObjectURL(song.src);
  song.src = URL.createObjectURL(file);
  songReady(name);
}

function dropYoutube() {
  yt?.player?.destroy?.();
  yt = null;
  $("ytWrap").hidden = true;
  $("ytWrap").replaceChildren(el("div", { id: "ytPlayer" }));
}

let ytApi = null;
function youtubeApi() {
  ytApi ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const script = el("script", { src: "https://www.youtube.com/iframe_api", onerror: () => { ytApi = null; reject(new Error(t("לא ניתן לטעון את הנגן של יוטיוב"))); } });
    document.head.append(script);
  });
  return ytApi;
}

const YT_ERRORS = { 2: t("הקישור אינו תקין."), 5: t("הסרטון לא ניתן לניגון כאן."), 100: t("הסרטון לא נמצא או שהוסר."), 101: t("בעל הסרטון לא מאפשר לנגן אותו מחוץ ליוטיוב. בחר סרטון אחר או קובץ."), 150: t("בעל הסרטון לא מאפשר לנגן אותו מחוץ ליוטיוב. בחר סרטון אחר או קובץ.") };

async function setYoutube(id) {
  dropYoutube();
  song.pause();
  song.removeAttribute("src");
  $("ytWrap").hidden = false;
  $("songName").textContent = t("טוען את הנגן של יוטיוב…");
  const mine = (yt = { id, player: null, ready: false });
  try {
    const YT = await youtubeApi();
    if (yt !== mine) return;
    mine.player = new YT.Player("ytPlayer", {
      videoId: id,
      playerVars: { playsinline: 1, rel: 0 },
      events: {
        onReady: () => { mine.ready = true; songReady(t`יוטיוב: ${mine.player.getVideoData?.().title || id}`); },
        onError: (e) => { $("songName").textContent = YT_ERRORS[e.data] ?? t`יוטיוב החזיר שגיאה ${e.data}.`; $("songName").classList.add("warn"); },
      },
    });
  } catch (err) {
    $("songName").textContent = err.message;
  }
}

// An alert plays the song for at least this long: if the browser or the player
// pauses it earlier (a tab in the background, a short clip that ended), it is
// started again until the time is up. The pause button ends this at once.
const MIN_PLAY = 60;
let songUntil = 0;
function keepSong() {
  if (Date.now() >= songUntil || songPlaying()) return;
  if (yt) {
    if (!yt.ready) return;
    if (yt.player.getPlayerState() === 0) yt.player.seekTo(0, true); // ended: from the top
    yt.player.playVideo();
  } else if (song.src) {
    if (song.ended) song.currentTime = 0;
    song.play().catch(() => {});
  }
}
setInterval(keepSong, 1000);
engine.addEventListener("frame", keepSong); // timers slow down behind the game; frames do not

const songPlaying = () => (yt ? yt.ready && [1, 3].includes(yt.player.getPlayerState()) : Boolean(song.src) && !song.paused && !song.ended);
function pauseSong() {
  if (yt?.ready) yt.player.pauseVideo();
  else song.pause();
}

/** Starts the song from the beginning, unless it is already playing. */
export function playSong() {
  if (yt ? !yt.ready : !song.src) return hint(t("הופעלה התראה, אבל עוד לא נבחר לה שיר."), true);
  if (songPlaying()) return;
  if (yt) {
    yt.player.seekTo(0, true);
    yt.player.playVideo();
    return;
  }
  song.currentTime = 0;
  song.play().catch(() => hint(t("הדפדפן חסם את השמע. לחץ פעם אחת על כפתור הנגינה כדי לאפשר אותו."), true));
}

$("songFile").onchange = async (e) => {
  const file = e.target.files[0];
  if (!file) return;
  $("songName").classList.remove("warn");
  setSong(file, file.name);
  kept.set("song", { type: "file" });
  await idb("readwrite", (store) => store.put({ name: file.name, blob: file }, "song")).catch(() => {});
};
$("songLink").onsubmit = (e) => {
  e.preventDefault();
  const id = youtubeId($("songUrl").value);
  $("songName").classList.toggle("warn", !id);
  if (!id) return ($("songName").textContent = t("לא זוהה סרטון יוטיוב בקישור הזה."));
  kept.set("song", { type: "youtube", id });
  setYoutube(id);
};
$("songTest").onclick = () => { songUntil = 0; pauseSong(); setTimeout(playSong, yt ? 150 : 0); };
$("songStop").onclick = () => { songUntil = 0; pauseSong(); };
{
  const saved = kept.get("song");
  if (saved?.type === "youtube" && youtubeId(saved.id)) setYoutube(saved.id);
  else idb("readonly", (store) => store.get("song")).then((file) => file && setSong(file.blob, file.name)).catch(() => {});
}
idb("readonly", (store) => store.get("shotDir")).then((dir) => dir && useDir(dir, false)).catch(() => {});

$("reset").onclick = () => {
  engine.resetCounters();
  banner.hide();
  $("log").replaceChildren();
  logShots.splice(0).forEach((url) => URL.revokeObjectURL(url));
  for (const card of cards.values()) card.count.textContent = "0";
};

$("export").onclick = () => {
  const data = {
    exportedAt: new Date().toISOString(),
    detectors: engine.detectors.map((d) => ({ id: d.id, name: d.name, type: d.type, region: d.region, now: engine.results.get(d.id)?.value ?? null, counted: engine.trackers.get(d.id)?.count ?? 0 })),
    events: engine.log,
  };
  const link = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })), download: `bossim-${Date.now()}.json` });
  link.click();
  URL.revokeObjectURL(link.href);
};

// ---------- Language ----------
// The other language is another page. Opening it ends a running share, so that is asked first.
for (const link of document.querySelectorAll("a[data-lang]")) {
  link.addEventListener("click", (e) => {
    if (!engine.running || confirm(t("מעבר לשפה אחרת פותח את הדף מחדש ועוצר את שיתוף המסך. ההגדרות נשמרות. להמשיך?"))) return;
    e.preventDefault();
    e.stopPropagation(); // and the choice is not remembered
  });
}

load();
renderMap();
refresh();
setInterval(refresh, 1000); // an alert ends by the clock, whether frames arrive or not
window.bossim = { scene, engine, desk, players, watcher, mapData, notifier, ping, puff, plan, shots, takeShot, addReady, cutTemplate, playSong, setSong, song, banner, refresh, renderMap, viewSettings, get demo() { return demo; }, get map() { return mapInfo; }, get atlas() { return atlas; } }; // for the console and tests
