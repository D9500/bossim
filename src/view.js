// Page furniture that has no say in what is detected: the colour theme, the
// rows of the event log, the banner that an alert raises, and the "what's new
// in the game" list. app.js decides when; this file draws.
import { icon, owl } from "./icons.js";
import { emblem } from "./towns.js";
import { picture } from "./art.js";
import { locale, t } from "./i18n.js";

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

// ---------- Theme ----------

const system = globalThis.matchMedia?.("(prefers-color-scheme: light)"); // absent outside a browser (the tests)
/** Applies "dark", "light" or "auto" (follow the computer) to the page. */
export function applyTheme(choice) {
  const theme = choice === "dark" || choice === "light" ? choice : system?.matches ? "light" : "dark";
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", theme === "light" ? "#f3f4fb" : "#0d0f1e");
}
/** Keeps an "auto" theme in step with the computer's setting. */
export function followSystem(currentChoice) {
  system?.addEventListener("change", () => { if (currentChoice() === "auto") applyTheme("auto"); });
}

// ---------- Event log ----------

const ROW_ICON = { alert: "bell", count: "check", in: "enter", out: "leave", shot: "camera", map: "pin", note: "info" };
const clock = (time) => new Date(time).toLocaleTimeString(locale);

/**
 * One row of the event log.
 * kind: alert | count | in | out | shot | map | note; mark: a town mark, for map rows;
 * thumb: { url, name } of a screenshot.
 */
export function logRow(kind, text, { time = Date.now(), mark, thumb = null, file = "" } = {}) {
  const badge = el("span", { className: "row-ico" }, kind === "map" ? emblem(mark, 22) : icon(ROW_ICON[kind] ?? "info", { size: 15 }));
  const row = el("li", { className: `row ${kind}` }, badge,
    el("div", { className: "row-body" }, el("span", { className: "row-text", textContent: text }), el("time", { textContent: clock(time), dateTime: new Date(time).toISOString() }),
      file ? el("span", { className: "row-file", textContent: file, title: file, dir: "ltr" }) : null));
  if (thumb) {
    const img = el("img", { src: thumb.url, alt: t`צילום מסך ${thumb.name}`, loading: "lazy" });
    if (thumb.w && thumb.h) Object.assign(img, { width: thumb.w, height: thumb.h }); // its place is kept before it loads, so the row does not jump
    const link = el("a", { href: thumb.url, target: "_blank", title: t("פתח בגודל מלא"), className: "row-thumb" }, img);
    row.append(link);
  }
  return row;
}

/** Adds a row on top of the log and keeps the log at a sane length. */
export function addRow(log, row, most = 200) {
  log.prepend(row);
  while (log.children.length > most) log.lastChild.remove();
}

// ---------- The alert banner ----------

const ago = (ms) => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 5 ? t("ממש עכשיו") : s < 60 ? t`לפני ${s} שניות` : s < 120 ? t("לפני דקה") : t`לפני ${Math.floor(s / 60)} דקות`;
};

export class Banner {
  /** root: the banner element; onMute: stop the song; onClose: the banner was dismissed. */
  constructor(root, { onMute, onClose }) {
    Object.assign(this, { root, onMute, onClose, alert: null });
    this.owl = owl(54);
    this.owl.dataset.state = "alert";
    this.title = el("b", { className: "banner-title" });
    this.where = el("span", { className: "banner-where" });
    this.facts = el("div", { className: "banner-facts" });
    this.boss = el("div", { className: "banner-boss" });
    this.mute = el("button", { type: "button", className: "small", onclick: () => { this.onMute(); this.mute.hidden = true; this.fact("song", "mute", t("השיר הושתק")); } }, icon("mute", { size: 15 }), t("השתק את השיר"));
    const close = el("button", { type: "button", className: "icon quiet", ariaLabel: t("סגור את ההתראה"), title: t("סגור"), onclick: () => this.hide() }, icon("close", { size: 16 }));
    root.replaceChildren(this.owl, el("div", { className: "banner-text" }, this.title, this.where, this.facts), this.boss, el("div", { className: "banner-actions" }, this.mute, close));
    setInterval(() => this.tick(), 1000);
  }

  /**
   * Raises the banner, or adds to the one that is up.
   * alert: { name, map, mark, time, count, boss, verified, song }. `verified`: the boss was found
   * on screen by its own picture; without it the alert is by size alone.
   */
  show(alert) {
    const again = Boolean(this.alert);
    this.alert = { ...alert, times: again ? this.alert.times + 1 : 1 };
    const times = this.alert.times;
    this.title.textContent = alert.verified ? (times > 1 ? t`הבוס הופיע! (${times} פעמים)` : t("הבוס הופיע!"))
      : times > 1 ? t`מפלצת גדולה הופיעה! (${times} פעמים)` : t("מפלצת גדולה הופיעה!");
    if (!again) this.facts.replaceChildren();
    this.mute.hidden = !alert.song;
    if (alert.song) this.fact("song", "music", t("השיר מתנגן"));
    this.boss.replaceChildren(...(alert.boss ? [picture(alert.boss, { box: 64, moving: true }),
      el("span", {}, el("small", { textContent: alert.verified ? t("אומת לפי התמונה") : t("הבוס של המפה") }), el("b", { textContent: alert.boss.name, dir: "ltr", lang: "en" }))] : []));
    this.root.hidden = false;
    this.tick();
  }

  /** Sets one line of what was done about the alert (the song, the pictures, the message). */
  fact(key, iconName, text, tone = "") {
    if (!this.alert) return;
    let node = this.facts.querySelector(`[data-key="${key}"]`);
    if (!node) { node = el("span", { className: "chip" }); node.dataset.key = key; this.facts.append(node); }
    node.className = `chip ${tone}`;
    node.replaceChildren(icon(iconName, { size: 14 }), el("span", { textContent: text }));
  }

  tick() {
    if (!this.alert) return;
    const age = Date.now() - this.alert.time;
    if (age > 180000) return this.hide(); // after three minutes it is history: the log has it
    this.where.replaceChildren(...(this.alert.map ? [emblem(this.alert.mark, 18), el("span", { textContent: this.alert.map, dir: "ltr", lang: "en" }), " · "] : []), ago(age));
  }

  get fresh() { return Boolean(this.alert) && Date.now() - this.alert.time < 60000; }

  hide() {
    if (!this.alert) return;
    this.alert = null;
    this.root.hidden = true;
    this.onClose();
  }
}

// ---------- What changed in the game's last update ----------

const day = (version) => `${version.slice(-2)}.${version.slice(-4, -2)}.${version.slice(-8, -4)}`;
const longDay = (version, to) => new Date(Date.UTC(+version.slice(-8, -4), version.slice(-4, -2) - 1, +version.slice(-2)))
  .toLocaleDateString(to, { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
/**
 * The day of a dump, out of its name ("1.1.0.0-20261217"): "17.12.2026" in Hebrew.
 * In other languages the month is written out ("17 December 2026"), since
 * numbers alone are read month first by some readers.
 */
export const dataDate = (version, to = locale) => (/\d{8}$/.test(version ?? "") ? (to.startsWith("he") ? day(version) : longDay(version, to)) : "");

/** A short line for the footer, and the full list for the dialog. `atlas` may be null. */
export function newsLine(atlas) {
  const c = atlas?.changes;
  if (!c) return "";
  const parts = [];
  if (c.newMaps.length) parts.push(c.newMaps.length === 1 ? t("מפה חדשה אחת") : t`${c.newMaps.length} מפות חדשות`);
  if (c.changedSpawns.length) parts.push(c.changedSpawns.length === 1 ? t("שינוי מפלצות במפה אחת") : t`שינוי מפלצות ב-${c.changedSpawns.length} מפות`);
  if (c.newMobs.length) parts.push(c.newMobs.length === 1 ? t("מפלצת חדשה אחת") : t`${c.newMobs.length} מפלצות חדשות`);
  return parts.join(", ");
}

export function drawNews(body, atlas) {
  const c = atlas?.changes;
  const mapRow = (m, extra = "") => el("li", {}, emblem(m.mark, 22), el("span", {}, el("b", { textContent: m.name, dir: "ltr", lang: "en" }), el("small", { textContent: `${m.street}${extra}`, dir: "ltr" })));
  const section = (title, items) => (items.length ? [el("h3", { textContent: `${title} (${items.length})` }), el("ul", { className: "news-list" }, ...items)] : []);
  if (!c) {
    return body.replaceChildren(el("p", { className: "note", textContent: atlas ? t`נתוני המשחק הם מעדכון ${dataDate(atlas.version)}. אין עדיין עדכון קודם להשוות אליו.` : t("נתוני המשחק לא נטענו.") }));
  }
  const nothing = !c.newMaps.length && !c.removedMaps.length && !c.renamedMaps.length && !c.changedSpawns.length && !c.newMobs.length;
  body.replaceChildren(...[
    el("p", { className: "note", textContent: t`עדכון המשחק מ-${dataDate(atlas.version)}, בהשוואה לעדכון מ-${dataDate(c.from)}. הרשימה נבנית לבד, מתוך קובצי המשחק, בכל פעם שהמשחק מתעדכן.` }),
    ...section(t("מפות חדשות"), c.newMaps.map((m) => mapRow(m))),
    ...section(t("מפות ששמן השתנה"), c.renamedMaps.map((m) => mapRow(m, t` · קודם: ${m.was}`))),
    ...section(t("מפות שהמפלצות בהן השתנו"), c.changedSpawns.map((m) => mapRow(m))),
    ...section(t("מפות שהוסרו"), c.removedMaps.map((m) => mapRow(m))),
    ...section(t("מפלצות חדשות"), c.newMobs.map((m) => el("li", {}, el("span", {}, el("b", { textContent: m.name, dir: "ltr", lang: "en" }))))),
    nothing ? el("p", { className: "note", textContent: t("בעדכון הזה לא השתנו מפות או מפלצות.") }) : null,
  ].filter(Boolean));
}
