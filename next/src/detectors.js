// Detector types and the counting rules. No DOM.
// A detector looks at one region of the frame and returns one number.
// To teach the system something new, add a type here: nothing else changes.
// The boss watch is put together here out of its parts: boss.js finds the
// boss, size.js how big the game is drawn, things.js what else is there.
import { changeRatio, colorRatio, findMatches, mapLabelShown, toGray } from "./vision.js";
import { kindsOf, framesOf, seekBosses } from "./boss.js";
import { learnSize, newSize, tellBoss } from "./size.js";
import { askThings, findPlayers, followMobs, overlap, watchMotion, within } from "./things.js";
import { t } from "./i18n.js";

const FOUND = 3; // monsters recognised by their pictures before the page says that the pictures fit this screen
const TRIED = 60; // things of a monster's size to try the pictures on, with none found, before it says that they do not
const LABEL_GONE = 20000; // milliseconds without the map label before it is taken to be folded or closed, not a torn picture

export const TYPES = {
  template: {
    label: t("ספירת תבנית"),
    about: t("סופר כמה פעמים דוגמה שסימנת מופיעה באזור"),
    unit: "",
    defaults: { threshold: 0.9 },
    /** value = number of appearances; boxes = where (relative to the region). */
    run(det, img) {
      if (!det.template) return { value: 0, boxes: [] };
      const hits = findMatches(toGray(img), det.template, { threshold: det.threshold });
      return { value: hits.length, boxes: hits.map((h) => ({ x: h.x, y: h.y, w: det.template.w, h: det.template.h })) };
    },
    key: (det, value) => value,
  },
  color: {
    label: t("אחוז צבע"),
    about: t("מודד איזה חלק מהאזור בצבע שבחרת (למשל מד חיים)"),
    unit: "%",
    defaults: { color: [255, 0, 0], tolerance: 40, trigger: 50 },
    run(det, img) {
      return { value: Math.round(colorRatio(img, det.color, det.tolerance) * 100), boxes: [] };
    },
    key: (det, value) => (value >= det.trigger ? 1 : 0),
  },
  change: {
    label: t("שינוי"),
    about: t("מודד כמה מהאזור השתנה מאז הבדיקה הקודמת"),
    unit: "%",
    defaults: { trigger: 10 },
    run(det, img, memory) {
      const gray = toGray(img);
      const value = Math.round(changeRatio(memory.prev, gray) * 100);
      memory.prev = gray;
      return { value, boxes: [] };
    },
    key: (det, value) => (value >= det.trigger ? 1 : 0),
  },
};

const clock = globalThis.performance ?? Date;
/** A name in the game's own language, kept in one piece inside a line written right to left. */
const ltr = (text) => `\u2066${text}\u2069`;
const names = (list) => list.map((m) => ltr(m.name ?? "")).join(", ");

/** What the watch goes by, in one word for the page (`watch`, and `why` there is nothing to go by), and said in full (`lines`). */
function basis(world, watched) {
  const all = world?.bosses ?? [], rest = all.filter((m) => !watched.includes(m));
  const pending = rest.filter((m) => world.looks?.[m.id]?.state === "loading"), blind = rest.filter((m) => !pending.includes(m));
  const watch = watched.length ? "picture" : pending.length ? "loading" : "none";
  const why = watched.length ? null : !world ? "map" : !all.length ? (world.muted?.length ? "off" : "boss") : pending.length ? "loading" : world.looksOff ? "art" : "picture";
  const lines = [];
  if (pending.length) lines.push(t`טוען את התמונות של ${names(pending)}`);
  if (blind.length) lines.push(world.looksOff ? t("הצגת התמונות כבויה בהגדרות התצוגה, ולכן אין זיהוי לפי תמונה") : t`אין תמונה של ${names(blind)}, ולכן אין עליו התראה`);
  if (why === "map") lines.push(t("המפה לא ידועה, ולכן אין בוס לחפש"));
  if (why === "off") lines.push(t`ההתראה על ${world.muted.map(ltr).join(", ")} כבויה לפי בחירתך`);
  if (why === "boss") lines.push(t("אין בוס במפה הזאת לפי נתוני המשחק, ולכן אין על מה להתריע"));
  return { watch, why, lines };
}

/**
 * Boss watch. It alerts on one thing only: a boss of the current map whose own
 * picture is found on the shared screen, anywhere on it, whatever else is
 * going on. Inside the marked area it also tells the regular monsters and the
 * players from each other, for the page to show; they never alert, and they
 * never hold an alert back.
 * The value is how many bosses are on screen now. It stays for `hold` seconds
 * after the last sighting, so one that is hidden for a moment does not come
 * and go; a screen that goes black ends it at once. The rest of the answer:
 *   boxes    the bosses seen in this check, in the marked area's pixels;
 *            `here`: the same in the whole picture's
 *   bosses   who was seen since the value went up from 0
 *   mobs, named   the regular monsters, and how many there are of each
 *   players, playerBoxes, tags   the players, and where their names are written
 *   marks    what moves and is none of these
 *   fits     whether the pictures fit this screen: true, false, or null for not known yet
 *   dark     the screen is black: on the way to another map or channel
 *   watch, why    what the alert goes by: "picture", "loading" (the pictures are on
 *            their way) or "none", because of: "map" (it is not known), "boss"
 *            (the map has none), "off" (the user switched it off), "art" (pictures
 *            are switched off on the page) or "picture" (the boss has none)
 *   wantScale     the size the pictures are to be prepared at, as that is how big
 *            the game was found to be drawn
 *   cost     how many milliseconds each part of the check took
 */
TYPES.outlier = {
  label: t("התראת בוס"),
  about: t("מתריע כשהבוס של המפה מופיע, אחרי אימות לפי התמונה שלו. מפלצות רגילות מזוהות ולא מפעילות התראה"),
  unit: "",
  counts: true,
  countLabel: t("התראות שנספרו"),
  stableFrames: 3,
  from: 0, // a boss that is already there when the watch begins is an alert too
  defaults: { scale: 1, hold: 8, again: 5, sound: true, ignorePlayers: true, playerSound: true },
  run(det, img, memory, now = Date.now(), world = null) {
    const frame = world?.frame?.() ?? img; // the whole shared picture, when the engine hands it over
    const at = world?.frame && world.at ? world.at : { x: 0, y: 0 }; // where the marked area is in it
    const made = world?.lookScale ?? 1; // the enlargement the pictures were prepared for
    const key = [made, world?.mapId, frame.width, frame.height].join();
    if (memory.key !== key) Object.assign(memory, { key, size: newSize(made), known: 0, tried: 0, mobs: [], after: {}, asked: new Map() });
    const cost = {};
    const timed = (part, work) => { const began = clock.now(), out = work(); cost[part] = (cost[part] ?? 0) + clock.now() - began; return out; };

    // The boss.
    const motion = timed("move", () => watchMotion(frame, memory, now));
    const { found, watched } = timed("seek", () => seekBosses(frame, world, memory, now));
    let wantScale = null;
    let sure = found.filter((b) => b.sure && timed("size", () => {
      const { boss, want } = tellBoss(frame, b, world, memory.size, now);
      wantScale ??= want;
      return boss;
    }));
    // The game's map label tells the game from its login and character select screens, whose
    // drawn mushrooms once made alerts (2026-12-21). Once it was seen in this watch, a boss
    // counts only on a picture that shows it.
    // The label may also go away for good: the minimap folded or closed while watching (2026-12-21,
    // by Mano). Gone for a while, a boss counts again where this map's regular monsters are told by
    // their pictures, which no login screen has.
    memory.checks = (memory.checks ?? 0) + 1;
    if (memory.checks % 25 === 1 && timed("game", () => mapLabelShown(frame))) Object.assign(memory, { labelled: true, labelAt: now });
    if (sure.length && memory.labelled) {
      if (timed("game", () => mapLabelShown(frame))) memory.labelAt = now;
      else if (now - memory.labelAt < LABEL_GONE || !memory.mobs.some((m) => !sure.some((b) => overlap(b, { x: m.x + m.w / 2, y: m.y + m.h / 2, w: 0, h: 0 })))) { // monsters away from the boss: a piece of it may pass for one
        memory.unlabelled = { at: now, names: sure.map((b) => b.name) };
        sure = [];
      }
    }
    const dark = motion.state === "dark" && !found.length;
    if (dark) Object.assign(memory, { lastSeen: -Infinity, boss: {}, mobs: [] });
    const held = () => (now - (memory.lastSeen ?? -Infinity) < det.hold * 1000 ? memory.held : 0);
    if (!held()) Object.assign(memory, { held: 0, seenBosses: [] }); // a new appearance: nobody was seen in it yet
    if (sure.length) {
      Object.assign(memory, { lastSeen: now, held: Math.max(sure.length, memory.held) });
      for (const b of sure) if (!memory.seenBosses.some((o) => o.id === b.id)) memory.seenBosses.push({ id: b.id, name: b.name });
    }

    // Everybody else, inside the marked area.
    timed("follow", () => followMobs(frame, world, memory, now));
    memory.mobs = memory.mobs.filter((m) => !sure.some((b) => overlap(b, { x: m.x + m.w / 2, y: m.y + m.h / 2, w: 0, h: 0 }))); // nothing regular inside a boss
    const things = within(motion.things, { x: at.x, y: at.y, w: img.width, h: img.height });
    const players = det.ignorePlayers === false || (motion.state !== "still" && motion.state !== "moved") ? [] : timed("players", () => findPlayers(img, at, things, motion, made, memory, now));
    const taken = new Set(players.flatMap((tag) => tag.things));
    const rest = things.filter((b) => !taken.has(b) && !sure.some((boss) => overlap(b, boss)));
    const { fresh, missed } = timed("ask", () => askThings(frame, rest, motion.f, world, memory, now));
    memory.known += fresh + sure.length; // a boss found by its picture shows as much
    memory.tried += missed;
    if (things.length && !sure.length) wantScale ??= timed("size", () => learnSize(frame, world, memory.mobs, things, memory.size, now));

    // What is said about it.
    const { watch, why, lines } = basis(world, watched);
    const tally = new Map();
    for (const m of memory.mobs) tally.set(m.name, (tally.get(m.name) ?? 0) + 1);
    const named = [...tally].map(([name, count]) => ({ name, count }));
    const measured = memory.size.settled || !(world?.mobs ?? []).some((m) => framesOf(world, m).length); // drawn bigger, a monster may pass for its own picture too
    const fits = !kindsOf(world).length ? null : memory.known >= FOUND ? measured || null : memory.tried >= TRIED ? false : null;
    const info = [
      sure.length ? t`על המסך עכשיו, מאומת לפי התמונה: ${sure.map((b) => ltr(`${b.name} ${Math.round(b.share * 100)}%`)).join(", ")}` : watched.length ? t`מחפש לפי התמונה: ${names(watched)}` : "",
      // Said, not kept silent: a boss seen but not counted, as the picture may not be the game (2026-12-21).
      memory.unlabelled && now - memory.unlabelled.at < 4000 ? t`${memory.unlabelled.names.map(ltr).join(", ")} נראה, אבל תווית המפה לא על המסך, אז זה לא נספר עדיין` : "",
      ...lines,
      named.length ? t`מפלצות רגילות שזוהו עכשיו: ${named.map((m) => ltr(`${m.name} ×${m.count}`)).join(", ")}`
        : fits === false ? t("אף מפלצת לא זוהתה כאן לפי תמונה. אם יש מפלצות על המסך, המשחק כנראה מוצג בגודל אחר, ואז גם הבוס לא יזוהה") : "",
      motion.state === "new" ? t("לומד את הרקע") : motion.state === "moved" ? t("המסך זז, לומד את הרקע מחדש") : "",
    ].filter(Boolean).join(". ");
    const here = ({ x, y, w, h, ...more }) => ({ x: x - at.x, y: y - at.y, w, h, ...more }); // in the marked area's pixels
    return {
      value: held(), info, watch, why, fits, named, dark, wantScale, unit: made, cost,
      bosses: [...memory.seenBosses],
      boxes: sure.map(({ x, y, w, h, name, how, score }) => here({ x, y, w, h, name, how, score })),
      here: sure.map(({ id, x, y, w, h }) => ({ id, x, y, w, h })),
      mobs: memory.mobs.map(({ x, y, w, h, name }) => here({ x, y, w, h, name })),
      marks: rest.filter((b) => !memory.mobs.some((m) => overlap(m, b))).map(here),
      players: players.length,
      playerBoxes: players.map((tag) => here(tag.things.reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)))), // the body: the biggest thing over the name
      tags: players.map(({ x, y, w, h }) => ({ x, y, w, h })), // in the order of playerBoxes
    };
  },
  key: (det, value) => value,
};
TYPES.template.counts = true;

let serial = 0;
export function newDetector(type) {
  serial += 1;
  return {
    id: `${Date.now().toString(36)}-${serial}`,
    type,
    name: `${TYPES[type].label} ${serial}`,
    region: { x: 0, y: 0, w: 1, h: 1 }, // share of the frame, 0..1
    ...structuredClone(TYPES[type].defaults),
  };
}

/**
 * Turns noisy per-frame readings into counted events.
 * A reading counts only after it repeats `stableFrames` times in a row, so a
 * one-frame flicker is ignored. `count` is the sum of all increases since the
 * start; the first stable reading is the baseline and counts nothing, unless
 * the tracker is told what to start `from`.
 */
export class Tracker {
  constructor(stableFrames = 2, from = null) {
    this.stableFrames = stableFrames;
    this.stable = from;
    this.candidate = null;
    this.seen = 0;
    this.count = 0;
  }

  /** Returns { from, to, added } when the stable reading changes, else null. */
  push(key) {
    if (key === this.candidate) this.seen += 1;
    else [this.candidate, this.seen] = [key, 1];
    if (this.seen < this.stableFrames || key === this.stable) return null;
    const from = this.stable;
    this.stable = key;
    if (from === null) return null;
    const added = Math.max(0, key - from);
    this.count += added;
    return { from, to: key, added };
  }
}
