// The live panel: how long the watch has been running, and when a boss is
// there, how long it has been there, its HP, and how much of the damage is the
// player's own. It is drawn on the page, and in a small window that stays on
// top of the game (the browser's Document Picture-in-Picture window).
// No picture of the boss goes in here: the window may lie over the game, and
// what is shared would then show a boss that is not there.
import { clock } from "./fight.js";
import { locale, rtl, t } from "./i18n.js";

const number = (n) => Math.round(n).toLocaleString(locale);
const percent = (v) => `${Math.round(v * 100)}%`;

/** One panel in a document. `onChannel(text)`: the user typed another channel. */
export class Panel {
  constructor(doc, { onChannel }) {
    const el = (tag, className, ...children) => { const node = doc.createElement(tag); node.className = className; node.append(...children); return node; };
    Object.assign(this, {
      state: el("span", "lp-state"), time: el("b", "lp-time"), name: el("span", "lp-name"), map: el("span", "lp-map"),
      hp: el("div", "lp-hp"), fill: el("i", "lp-fill"), hpText: el("div", "lp-line"), done: el("div", "lp-line lp-soft"),
      split: el("div", "lp-split"), own: el("i", "lp-own"), splitText: el("div", "lp-line"), run: el("span", "lp-run"), last: el("div", "lp-line lp-soft"),
      ch: el("span", "lp-chno"), chText: el("bdi", ""), dot: el("i", "lp-dot"), tip: el("div", "lp-line lp-soft"),
      times: el("b", "lp-times"), timesText: el("span", ""), visits: el("ol", "lp-visits"),
    });
    this.dot.setAttribute("aria-hidden", "true"); // the line under it says the same in words
    this.chText.dir = "ltr";
    this.ch.append(this.dot, this.chText);
    this.count = el("div", "lp-count", this.times, this.timesText);
    this.channel = el("input", "lp-channel");
    Object.assign(this.channel, { type: "number", min: 1, max: 99, inputMode: "numeric", onchange: () => onChannel(this.channel.value) });
    this.map.dir = this.name.dir = "ltr";
    this.time.dir = "ltr";
    for (const node of [this.hp, this.split]) node.setAttribute("aria-hidden", "true"); // the line under each says the same in words
    this.hp.append(this.fill);
    this.split.append(this.own);
    this.fight = el("div", "lp-fight", this.hp, this.hpText, this.done, this.split, this.splitText);
    this.root = el("div", "live-panel",
      el("div", "lp-top", this.state, this.run),
      el("div", "lp-main", this.time, this.ch),
      this.tip,
      this.name,
      this.last,
      this.fight,
      this.count,
      this.visits,
      el("div", "lp-foot", this.map, el("label", "lp-ch", doc.createTextNode(t("ערוץ")), this.channel)));
    this.was = {};
  }

  set(key, node, text) { if (this.was[key] !== text) { this.was[key] = text; node.textContent = text; } }

  /**
   * s: { now, running, run (ms), map, channel, known (the channel was read or
   * typed since the watch began), fight (a Fight or null), since (ms since the
   * last boss here was gone, or null), visits (the rows of the bosses that came
   * since the detector was started, the newest first) }
   */
  update({ now, running, run, map, channel, world = "", known = false, fight, since = null, visits = [] }) {
    const live = fight && fight.here(now);
    const tone = live ? "boss" : running ? "on" : "off";
    if (this.root.dataset.tone !== tone) this.root.dataset.tone = tone;
    this.set("state", this.state, live ? t("הבוס כאן!") : fight ? (fight.over ? t("הבוס כבר לא כאן") : t("הבוס לא נראה כרגע")) : running ? t("שומר על המפה") : t("הגלאי לא פועל"));
    this.set("time", this.time, fight ? clock(fight.age(now)) : running ? clock(run) : "--:--");
    this.set("name", this.name, fight ? fight.boss.name : "");
    this.set("ch", this.chText, `${world && channel ? `${world} ` : ""}Ch.${channel || "#"}`);
    const asks = known ? "known" : running && known !== null ? "ask" : "off"; // null: the demo screen has no channels
    if (this.ch.dataset.state !== asks) this.ch.dataset.state = asks;
    this.set("tip", this.tip, asks !== "ask" ? "" : channel ? t("הערוץ מהפעם הקודמת. פתח במשחק את חלון הערוצים כדי לאמת אותו.") : t("בחר ערוץ במסך הכניסה למשחק, או פתח במשחק את חלון הערוצים, והמספר ייקרא לבד."));
    this.set("times", this.times, String(visits.length));
    this.set("timesText", this.timesText, visits.length === 1 ? t("הופעה של הבוס מאז שהופעל הגלאי") : t("הופעות של הבוס מאז שהופעל הגלאי"));
    const key = visits.map((v) => `${v.at}/${v.channel}`).join();
    if (this.was.visits !== key) {
      this.was.visits = key;
      this.visits.hidden = !visits.length;
      this.visits.replaceChildren(...visits.slice(0, 50).map((v, i) => {
        const doc = this.root.ownerDocument, row = doc.createElement("li"), time = doc.createElement("time"), where = doc.createElement("bdi"), no = doc.createElement("span");
        no.className = "lp-no";
        no.textContent = String(visits.length - i);
        time.textContent = new Date(v.at).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
        where.dir = "ltr";
        where.textContent = `Ch.${v.channel || "?"}`;
        row.append(no, time, where);
        return row;
      }));
    }
    this.set("run", this.run, fight && running ? t`הגלאי פועל ${clock(run)}` : fight || !running ? "" : t("זמן ריצה"));
    this.set("map", this.map, map || "");
    this.set("last", this.last, !fight && running && since !== null ? t`הבוס האחרון כאן נעלם לפני ${clock(since)}` : "");
    const input = this.channel;
    if (input.ownerDocument.activeElement !== input && input.value !== channel) input.value = channel;
    if (this.fight.hidden === Boolean(fight)) this.fight.hidden = !fight;
    if (!fight) return;
    const { left, by, done, mine } = fight, { hp } = fight.boss;
    this.hp.dataset.by = by ?? "none";
    this.fill.style.transform = left === null ? "" : `scaleX(${Math.min(1, Math.max(0, left))})`;
    this.set("hp", this.hpText, left === null ? (hp ? t`חיים מלאים: ${number(hp)}. עוד לא נקרא נזק.` : t("עוד לא נקרא נזק."))
      : by === "bar" ? (hp ? t`נשארו ${percent(left)} · ${number(left * hp)} מתוך ${number(hp)}` : t`נשארו ${percent(left)}`)
        : t`נשארו לכל היותר ${percent(left)} · ${number(left * hp)} מתוך ${number(hp)}`);
    this.set("done", this.done, done === null ? "" : by === "bar" ? t`ירד נזק של ${number(done)} (${percent(1 - left)})` : t`נקרא נזק של ${number(done)} לפחות (${percent(1 - left)})`);
    if (this.split.hidden === (mine !== null)) this.split.hidden = mine === null;
    this.own.style.transform = `scaleX(${Math.min(1, Math.max(0, mine ?? 0))})`;
    this.set("split", this.splitText, mine === null ? (fight.casts ? "" : t("החלק שלך יוצג אחרי שתפגע בבוס עם מיומנות שצורכת MP.")) : t`אתה בערך ${percent(mine)} · אחרים ${percent(1 - mine)} (מהנזק שנקרא)`);
  }
}

/** The window on top of the game. */
export class Floating {
  /** onChannel as in Panel; onChange: it was opened or closed. */
  constructor({ onChannel, onChange }) { Object.assign(this, { onChannel, onChange, win: null, panel: null }); }

  static get supported() { return "documentPictureInPicture" in globalThis; }
  get open() { return Boolean(this.win); }

  /** Only from a click: the browser does not let a page open it by itself. */
  async toggle() {
    if (this.win) return void this.win.close();
    const win = await documentPictureInPicture.requestWindow({ width: 320, height: 290 });
    const { document: doc } = win, page = document.documentElement;
    Object.assign(doc.documentElement, { lang: page.lang, dir: rtl ? "rtl" : "ltr" });
    doc.documentElement.dataset.theme = "dark"; // over a game, always
    doc.title = t("חלון הבוס");
    for (const link of document.querySelectorAll('link[rel="stylesheet"]')) { const copy = doc.createElement("link"); copy.rel = "stylesheet"; copy.href = link.href; doc.head.append(copy); }
    doc.body.className = "floating";
    this.panel = new Panel(doc, { onChannel: this.onChannel });
    doc.body.append(this.panel.root);
    this.win = win;
    win.addEventListener("pagehide", () => { this.win = this.panel = null; this.onChange(); });
    this.onChange();
  }

  update(state) { this.panel?.update(state); }
}
