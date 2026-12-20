// The map card: the town emblem next to the map's name, the map's boss and
// what its alert goes by, a to-scale line-up of the map's monsters, and the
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

/** The size from which a thing is counted: the regular size plus `percent`, in both directions. */
export const limit = (ref, percent) => ({ w: ref.w * (1 + percent / 100), h: ref.h * (1 + percent / 100) });

/**
 * A monster against the map's regular size, by the game data: how much wider
 * and taller it is in percent, the smaller of the two (`least`), and whether
 * the size detector would count it (bigger by `percent` or more both ways).
 */
export function compare(mob, ref, percent) {
  if (!mob?.w || !mob.h || !ref?.w || !ref.h) return null;
  const wider = Math.round((mob.w / ref.w - 1) * 100);
  const taller = Math.round((mob.h / ref.h - 1) * 100);
  const bar = limit(ref, percent);
  return { wider, taller, least: Math.min(wider, taller), counted: mob.w >= bar.w && mob.h >= bar.h };
}

/** How far a monster is on the way to being counted: 1 = exactly at the limit. */
export function reach(mob, ref, percent) {
  if (!mob?.w || !mob.h || !ref?.w || !ref.h) return null;
  const bar = limit(ref, percent);
  return Math.min(mob.w / bar.w, mob.h / bar.h);
}

/** The regular monsters and the bosses of a map, one entry per name. */
export function cast(mobs) {
  const once = (list) => list.filter((m, i) => list.findIndex((o) => o.name === m.name && o.w === m.w && o.h === m.h) === i);
  return { regular: once(mobs.filter((m) => !m.boss)), bosses: once(mobs.filter((m) => m.boss)) };
}

/**
 * Who stands in the line-up, and at what scale: the bosses and the biggest
 * regular monsters (one of each size), small to big, all drawn at one scale
 * `k` (page pixels per game pixel) that fits `width` x `height`. `regular` and
 * `limit` are the heights of the two lines, in page pixels.
 */
export function lineup(mobs, ref, percent, { width = 330, height = 118, gap = 12, most = 6, maxScale = 2.2 } = {}) {
  const { regular, bosses } = cast(mobs.filter((m) => m.w && m.h));
  const picked = [];
  for (const m of [...regular].sort((a, b) => b.w * b.h - a.w * a.h)) {
    if (picked.length >= Math.max(1, most - bosses.length)) break;
    if (!picked.some((p) => p.w === m.w && p.h === m.h)) picked.push(m);
  }
  const items = [...picked.reverse(), ...[...bosses].sort((a, b) => a.h - b.h).slice(0, most)];
  if (!items.length) return null;
  const bar = ref ? limit(ref, percent) : null;
  const top = Math.max(...items.map((m) => m.h), bar ? bar.h : 0);
  const across = items.reduce((sum, m) => sum + m.w, 0);
  const k = Math.min(maxScale, height / top, (width - gap * (items.length - 1)) / across);
  return { k, items: items.map((m) => ({ mob: m, w: m.w * k, h: m.h * k })), regular: ref ? ref.h * k : null, limit: bar ? bar.h * k : null };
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
 * own picture, so one that has none (`art`) cannot be. `bySize`: the size rule
 * is switched on in the boss watch too, so the card also says how each boss
 * compares with the regular size (`info.ref`, see worldOf).
 */
export function bossBlock(info, percent, { off = new Set(), toggle = null, bySize = false } = {}) {
  const { regular, bosses } = cast(info.mobs);
  if (!bosses.length) {
    if (!info.mobs.length) return null;
    return el("p", { className: "boss-none" }, icon("info", { size: 15 }),
      el("span", { textContent: bySize ? t`אין בוס קבוע במפה הזאת לפי נתוני המשחק. לפי גודל, כל מה שגדול מהרגיל ב-${percent}% ומעלה ייספר.` : t("אין בוס קבוע במפה הזאת לפי נתוני המשחק, ולכן לא תופעל כאן התראה.") }));
  }
  return el("div", { className: "bosses" }, ...bosses.map((boss) => {
    const muted = off.has(boss.id);
    const c = regular.length ? compare(boss, info.ref, percent) : null;
    const verdict = muted ? chip("warn", "warn", t("ההתראה עליו כבויה לפי בחירתך: הופעתו לא תפעיל התראה"))
      : Number.isInteger(boss.art) ? chip("ok", "check", t("ההתראה מופעלת כשהוא מזוהה על המסך לפי התמונה שלו"))
      : chip("warn", "warn", bySize ? t("אין לו תמונה במאגר: ייספר לפי גודל בלבד") : t("אין לו תמונה במאגר, ולכן אי אפשר לאמת אותו. אפשר להפעיל התראה לפי גודל בכרטיס הגלאי"));
    const sizeNote = !bySize || muted ? null
      : !regular.length ? chip("", "ruler", t("אין במפה מפלצות רגילות, לכן לפי הגודל בלבד הוא לא ייספר"))
      : !c ? chip("", "ruler", t("גודל הבוס לא ידוע"))
      : c.counted ? chip("", "ruler", t`לפי גודל: גדול מהרגילות ב-${c.least}% לפחות, מעל הסף של ${percent}%`)
      : chip("", "ruler", t`לפי גודל: גדול מהרגילות רק ב-${Math.max(0, c.least)}%, מתחת לסף של ${percent}%`);
    const box = toggle ? el("input", { type: "checkbox", checked: !muted, onchange: (e) => toggle(boss, e.target.checked) }) : null;
    if (box) {
      box.dataset.boss = boss.id;
      box.setAttribute("aria-describedby", `boss-name-${boss.id}`); // which boss the box is about, when a map has two
    }
    return el("div", { className: "boss-card" },
      picture(boss, { box: 76, moving: true }),
      el("div", { className: "boss-text" },
        el("span", { className: "boss-tag" }, icon("crown", { size: 14 }), t("הבוס של המפה")),
        el("b", { id: `boss-name-${boss.id}`, textContent: boss.name, dir: "ltr", lang: "en" }),
        el("span", { className: "boss-meta", textContent: [boss.level ? t`רמה ${boss.level}` : "", boss.w ? t`${dims(boss.w, boss.h)} פיקסלים` : ""].filter(Boolean).join(" · ") }),
        verdict,
        sizeNote,
        box && el("label", { className: "check boss-count" }, box, el("span", { textContent: t("להתריע כשהוא מופיע") }))));
  }));
}

/**
 * The to-scale line-up, with a line at the regular size and, when the size
 * rule is on (`bySize`), a line where counting by size starts. `width`: the
 * room it has on the page.
 */
export function chart(info, percent, width = 330, bySize = false) {
  const row = lineup(info.mobs, info.ref, percent, { width });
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
  const stage = el("div", { className: "lineup" }, ...figures, line("regular", row.regular, t("גודל רגיל")),
    bySize ? line("limit", row.limit, t`לפי גודל נספר מכאן (\u2066+${percent}%\u2069)`) : null);
  stage.style.minBlockSize = `${Math.round(Math.max(bySize ? row.limit : row.regular, ...row.items.map((i) => i.h))) + 64}px`; // room for the upper line's label above, and two lines of names below
  return el("figure", { className: "chart" }, stage,
    el("figcaption", { textContent: bySize ? t("המפלצות של המפה ביחס הגודל האמיתי ביניהן. לפי גודל, מה שעובר את הקו העליון ברוחב ובגובה נספר.") : t("המפלצות של המפה ביחס הגודל האמיתי ביניהן.") }));
}

/**
 * One row a monster: picture, name, level and size, and how many there are.
 * `off`: bosses whose alert the user switched off. `bySize`: the size rule is
 * on, so each row also shows how close the monster is to being counted by it.
 */
export function roster(info, percent, off = new Set(), bySize = false) {
  return info.mobs.map((m) => {
    const far = bySize ? reach(m, info.ref, percent) : null;
    const meter = far === null ? null : el("span", { className: `meter${far >= 1 ? " over" : ""}`, title: t`${Math.round(far * 100)}% מהגודל שממנו נספר` }, el("i"));
    if (meter) meter.firstChild.style.inlineSize = `${Math.round(Math.min(1, far) * 100)}%`;
    return el("li", { className: m.boss ? "boss" : "" },
      picture(m, { box: 38 }),
      el("div", { className: "mob-text" },
        el("b", { dir: "ltr", lang: "en" }, m.name, m.boss ? icon("crown", { size: 13, label: t("בוס") }) : null),
        el("span", { textContent: [m.level ? t`רמה ${m.level}` : "", m.w ? dims(m.w, m.h) : t("גודל לא ידוע"), m.boss ? (off.has(m.id) ? t("בוס, ההתראה עליו כבויה") : t("בוס")) : ""].filter(Boolean).join(" · ") }),
        meter),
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
