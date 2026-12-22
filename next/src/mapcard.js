// The map card: the town emblem next to the map's name, the map's boss, a to-scale line-up of the map's monsters, and the
// list of them. The first half is plain arithmetic, used
// by tests too; the second half builds the page elements.
import { emblem, scenery, townOf } from "./towns.js";
import { picture } from "./art.js";
import { icon } from "./icons.js";
import { t } from "./i18n.js";

/**
 * A size as text, "width×height". The page is written right to left, where a
 * bare "63×58" would be shown as "58×63": the marks around it keep it in order.
 */
export const dims = (w, h) => `\u2066${Math.round(w)}×${Math.round(h)}\u2069`;

/** The regular monsters and the bosses of a map, one entry per name. */
export function cast(mobs) {
  const once = (list) => list.filter((m, i) => list.findIndex((o) => o.name === m.name && o.w === m.w && o.h === m.h) === i);
  return { regular: once(mobs.filter((m) => !m.boss)), bosses: once(mobs.filter((m) => m.boss)) };
}

/**
 * Who stands in the line-up, and at what scale: the bosses and the biggest
 * regular monsters (one of each size), small to big, all drawn at one scale
 * `k` (page pixels per game pixel) that fits `width` x `height`. `regular` is
 * the height of the line at the regular size, in page pixels.
 */
export function lineup(mobs, ref, { width = 330, height = 118, gap = 12, most = 6, maxScale = 2.2 } = {}) {
  const { regular, bosses } = cast(mobs.filter((m) => m.w && m.h));
  const picked = [];
  for (const m of [...regular].sort((a, b) => b.w * b.h - a.w * a.h)) {
    if (picked.length >= Math.max(1, most - bosses.length)) break;
    if (!picked.some((p) => p.w === m.w && p.h === m.h)) picked.push(m);
  }
  const items = [...picked.reverse(), ...[...bosses].sort((a, b) => a.h - b.h).slice(0, most)];
  if (!items.length) return null;
  const top = Math.max(...items.map((m) => m.h), ref?.h ?? 0);
  const across = items.reduce((sum, m) => sum + m.w, 0);
  const k = Math.min(maxScale, height / top, (width - gap * (items.length - 1)) / across);
  return { k, items: items.map((m) => ({ mob: m, w: m.w * k, h: m.h * k })), regular: ref ? ref.h * k : null };
}

/** Every map that has a boss, by the snapshot of the game data: [{ map, boss }], weakest boss first. */
export function bossMaps(atlas) {
  const out = [];
  for (const map of atlas?.maps ?? []) {
    for (const id of Object.keys(map.mobs ?? {})) {
      const mob = atlas.mobs[id];
      if (mob?.boss) out.push({ map, boss: { id, ...mob } });
    }
  }
  return out.sort((a, b) => (a.boss.level ?? 0) - (b.boss.level ?? 0) || a.map.id.localeCompare(b.map.id));
}

// ---------- Page elements ----------

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};

/** The emblem, the map's name and where it is. `info` may be null: no map yet. */
export function mapHead(info) {
  if (!info) {
    return el("div", { className: "map-head unknown" }, emblem(null, 44),
      el("div", {}, el("b", { textContent: t("עוד לא זוהתה מפה") }), el("span", { textContent: t("השם נקרא מהמסך המשותף") })));
  }
  const town = townOf(info.mark);
  const where = [info.street, town && town.name !== info.street ? town.name : ""].filter(Boolean).join(" · ");
  return el("div", { className: "map-head known" }, scenery(info.mark), emblem(info.mark, 52),
    el("div", {}, el("b", { textContent: info.name, dir: "ltr", lang: "en" }), el("span", { textContent: where, dir: "ltr", lang: "en" })));
}

function chip(kind, iconName, text) {
  return el("span", { className: `chip ${kind}` }, icon(iconName, { size: 14 }), el("span", { textContent: text }));
}

/**
 * The map's bosses with their pictures, what the alert on each goes by, and
 * the user's say on it: a tick box, ticked unless the boss's id is in `off`.
 * `toggle(boss, on)` is called when the box changes. A boss is verified by its
 * own picture, so one that has none (`art`) cannot be.
 */
export function bossBlock(info, { off = new Set(), toggle = null } = {}) {
  const { bosses } = cast(info.mobs);
  if (!bosses.length) {
    if (!info.mobs.length) return null;
    return el("p", { className: "boss-none" }, icon("info", { size: 15 }),
      el("span", { textContent: t("אין בוס קבוע במפה הזאת לפי נתוני המשחק, ולכן לא תופעל כאן התראה.") }));
  }
  return el("div", { className: "bosses" }, ...bosses.map((boss) => {
    const muted = off.has(boss.id);
    const verdict = muted ? chip("warn", "warn", t("ההתראה עליו כבויה לפי בחירתך: הופעתו לא תפעיל התראה"))
      : Number.isInteger(boss.art) ? chip("ok", "check", t("ההתראה מופעלת כשהוא מזוהה על המסך לפי התמונה שלו"))
      : chip("warn", "warn", t("אין לו תמונה במאגר, ולכן אי אפשר לאמת אותו ולא תופעל עליו התראה"));
    const box = toggle ? el("input", { type: "checkbox", checked: !muted, onchange: (e) => toggle(boss, e.target.checked) }) : null;
    if (box) {
      box.dataset.boss = boss.id;
      box.setAttribute("aria-describedby", `boss-name-${boss.id}`); // which boss the box is about, when a map has two
    }
    const card = el("div", { className: "boss-card" },
      picture(boss, { box: 76, moving: true }),
      el("div", { className: "boss-text" },
        el("span", { className: "boss-tag" }, icon("crown", { size: 14 }), t("הבוס של המפה")),
        el("b", { id: `boss-name-${boss.id}`, textContent: boss.name, dir: "ltr", lang: "en" }),
        el("span", { className: "boss-meta", textContent: [boss.level ? t`רמה ${boss.level}` : "", boss.w ? t`${dims(boss.w, boss.h)} פיקסלים` : ""].filter(Boolean).join(" · ") }),
        verdict,
        box && el("label", { className: "check boss-count" }, box, el("span", { textContent: t("להתריע כשהוא מופיע") }))));
    card.dataset.alert = muted ? "off" : Number.isInteger(boss.art) ? "on" : "blind"; // blind: no picture to verify it by
    return card;
  }));
}

/** The to-scale line-up, with a line at the regular size. `width`: the room it has on the page. */
export function chart(info, width = 330) {
  const row = lineup(info.mobs, info.ref, { width });
  if (!row || !info.ref) return null;
  const figures = row.items.map(({ mob, w, h }) => {
    const body = el("span", { className: `body${mob.boss ? " boss" : ""}` }, picture(mob, { scale: row.k }));
    body.style.inlineSize = `${Math.max(6, w)}px`;
    body.style.blockSize = `${Math.max(6, h)}px`;
    return el("span", { className: "figure", title: `${mob.name}: ${mob.w}×${mob.h}` }, body,
      el("span", { className: "figure-name", textContent: mob.name, dir: "ltr", lang: "en" }));
  });
  const line = (cls, px, text) => {
    const node = el("span", { className: `line ${cls}` }, el("i", { textContent: text }));
    node.style.insetBlockEnd = `${px}px`;
    return node;
  };
  const stage = el("div", { className: "lineup" }, ...figures, line("regular", row.regular, t("גודל רגיל")));
  stage.style.minBlockSize = `${Math.round(Math.max(row.regular, ...row.items.map((i) => i.h))) + 64}px`; // room for the upper line's label above, and two lines of names below
  return el("figure", { className: "chart" }, stage,
    el("figcaption", { textContent: t("המפלצות של המפה ביחס הגודל האמיתי ביניהן.") }));
}

/**
 * One row a monster: picture, name, level and size, and how many there are.
 * `off`: bosses whose alert the user switched off.
 */
export function roster(info, off = new Set()) {
  return info.mobs.map((m) => {
    return el("li", { className: m.boss ? "boss" : "" },
      picture(m, { box: 38 }),
      el("div", { className: "mob-text" },
        el("b", { dir: "ltr", lang: "en" }, m.name, m.boss ? icon("crown", { size: 13, label: t("בוס") }) : null),
        el("span", { textContent: [m.level ? t`רמה ${m.level}` : "", m.w ? dims(m.w, m.h) : t("גודל לא ידוע"), m.boss ? (off.has(m.id) ? t("בוס, ההתראה עליו כבויה") : t("בוס")) : ""].filter(Boolean).join(" · ") })),
      el("span", { className: "mob-count", textContent: `×${m.count}`, title: t`${m.count} במפה` }));
  });
}

/** The bosses of the game as cards to pick a map from: picture, name, level, and the map with its town emblem. */
export function bossCards(list, pick) {
  return list.map(({ map, boss }) => el("li", {},
    el("button", { type: "button", className: "boss-pick", title: t`בחר את המפה ${map.name}`, onclick: () => pick(map) },
      picture(boss, { box: 64 }),
      el("span", { className: "boss-pick-text" },
        el("b", { textContent: boss.name, dir: "ltr", lang: "en" }),
        el("small", { textContent: [boss.level ? t`רמה ${boss.level}` : "", boss.w ? dims(boss.w, boss.h) : ""].filter(Boolean).join(" · ") }),
        el("span", { className: "boss-pick-map" }, emblem(map.mark, 18), el("span", { textContent: map.name, dir: "ltr", lang: "en" }))))));
}
