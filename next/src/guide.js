// Where things stand on the way to a working watch, and what to do next.
// stage() and steps() turn plain facts into the state the page shows (tests
// use them); the rest draws the status pill and the four-step guide.
import { icon } from "./icons.js";
import { emblem } from "./towns.js";
import { t } from "./i18n.js";

/**
 * Facts: { sharing, demo, picking, map, mark, mapAuto, mapWarn, outliers,
 * others, watch, why, boss, fits, alert }.
 *   map: the current map's name, or null; mark: its town; mapAuto: the name is read off the
 *   screen (false: picked by hand); mapWarn: reading it failed;
 *   outliers / others: how many boss watches / other detectors there are;
 *   watch: what the alert goes by, as the boss watch says: "picture" (the boss's own picture),
 *   "loading" or "none"; why: why there is no picture to go by ("map", "boss",
 *   "off", "art", "picture"); boss: the names of the bosses that are looked for;
 *   fits: false when the monsters' pictures were tried on this screen again and again and nothing was found;
 *   alert: an alert is up.
 */
export function stage(f) {
  if (f.alert) return "alert";
  if (!f.sharing) return "idle";
  if (!f.outliers && !f.others) return "mark";
  if (!f.outliers) return "watching"; // only the general-purpose detectors: they count from the first check
  if (f.watch === "picture") return f.fits === false ? "blind" : "watching";
  if (f.watch === "none") return f.why === "map" && f.mapAuto !== false && !f.mapWarn ? "loading" : "blind"; // the map is still being read
  return "loading"; // the pictures are on their way, or the first check has not run yet
}

/** Why nothing can raise an alert, in one word: the watch's own `why`, or "fit" (things of a monster's size keep showing up, and no monster is recognised in them). */
export const reason = (f) => (f.watch === "picture" && f.fits === false ? "fit" : f.why ?? "picture");

// What is said when nothing can raise an alert: the status line, and the fourth step.
const BLIND = {
  map: { text: t("אין מפה, אין בוס לחפש"), title: t("המפה לא ידועה"), help: t("בלי מפה אין בוס לחפש. בחר אותה ידנית בכרטיס המפה."), action: "pick" },
  boss: { text: t("אין בוס במפה הזאת"), title: t("אין בוס במפה הזאת"), help: t("לפי נתוני המשחק אין כאן בוס, ולכן לא תופעל כאן התראה.") },
  off: { text: t("ההתראה על הבוס כבויה"), title: t("ההתראה על הבוס כבויה"), help: t("כך סימנת בכרטיס המפה. סמן שם שוב כדי לקבל התראה.") },
  art: { text: t("התמונות כבויות, אין זיהוי בוס"), title: t("הצגת התמונות כבויה"), help: t("הבוס מזוהה לפי התמונה שלו. הפעל את התמונות בהגדרות התצוגה.") },
  picture: { text: t("אין תמונה של הבוס"), title: t("אין תמונה של הבוס"), help: t("בלי תמונה אי אפשר לאמת אותו, ולכן לא תופעל עליו התראה.") },
  fit: { text: t("אף מפלצת לא זוהתה לפי תמונה"), title: t("אף מפלצת לא זוהתה לפי תמונה"), help: t("אם יש מפלצות על המסך, שתף את חלון המשחק עצמו, בגודלו המקורי.") },
};

export const STAGES = {
  idle: { tone: "idle", text: t("המסך לא משותף") },
  mark: { tone: "brand", text: t("מחכה לסימון אזור") },
  loading: { tone: "learn", text: t("טוען את תמונות הבוס") },
  blind: { tone: "warn", text: t("אין על מה להתריע") },
  watching: { tone: "ok", text: t("שומר על המפה") },
  alert: { tone: "alert", text: t("הבוס הופיע!") },
};

/** The one line of the status pill. */
export function statusText(name, f) {
  if (name === "watching" && f.map) return `${STAGES.watching.text}: ${f.map}`;
  if (name === "loading" && f.why === "map") return t("מזהה את המפה");
  if (name === "blind") return BLIND[reason(f)].text;
  return STAGES[name].text;
}

/** The fourth step: is the map watched, and by what. */
function watchStep(f) {
  const step = (state, title, help, rest = {}) => ({ key: "watch", state, title, help, ...rest });
  if (!f.sharing || !f.outliers) return step("todo", t("שמירה על המפה"), t("הבוס מזוהה לפי התמונה שלו. מפלצות רגילות לא מפעילות התראה."));
  const name = stage({ ...f, alert: false });
  if (name === "loading") {
    return f.why === "map" ? step("busy", t("מחכה לזיהוי המפה"), t("הבוס שמחפשים נקבע לפי המפה."))
      : step("busy", t("טוען את תמונות הבוס"), t("התמונות נטענות מ-maplestory.io."));
  }
  if (name === "blind") {
    const why = BLIND[reason(f)];
    return step("warn", why.title, why.help, why.action ? { action: why.action } : {});
  }
  return step("done", t("שומר"), f.boss ? t`מחפש את \u2066${f.boss}\u2069 לפי התמונה שלו. מפלצות רגילות לא מפעילות התראה.` : t("מפלצות רגילות לא מפעילות התראה."));
}

/** The four steps, each { key, state, title, help, action? }. state: done | now | busy | warn | todo. */
export function steps(f) {
  return [
    f.sharing
      ? { key: "share", state: "done", title: f.demo ? t("מסך ההדגמה פועל") : t("המסך משותף"), help: t("התמונה נקראת במחשב הזה בלבד.") }
      : { key: "share", state: "now", title: t("שתף את חלון המשחק"), help: t("התמונה נקראת במחשב הזה בלבד, דבר לא נשלח."), action: "share" },
    !f.sharing ? { key: "map", state: "todo", title: t("זיהוי המפה"), help: t("שם המפה נקרא מהמסך.") }
      : f.map ? { key: "map", state: "done", title: f.map, ltr: true, help: t("המפלצות והגדלים שלהן נטענו."), mark: f.mark ?? "" }
      : f.mapAuto === false ? { key: "map", state: "warn", title: t("הזיהוי האוטומטי כבוי"), help: t("בחר מפה ידנית, או הפעל שוב את הזיהוי בכרטיס המפה."), action: "pick" }
      : f.mapWarn ? { key: "map", state: "warn", title: t("המפה לא זוהתה"), help: t("בחר אותה ידנית: בלי מפה אין בוס לחפש."), action: "pick" }
      : { key: "map", state: "busy", title: t("מזהה את המפה…"), help: t("קורא את השם מהפינה השמאלית העליונה.") },
    !f.sharing ? { key: "mark", state: "todo", title: t("סימון אזור הציד"), help: t("מלבן סביב המקום שבו המפלצות מופיעות.") }
      : f.outliers ? { key: "mark", state: "done", title: t("האזור מסומן"), help: t("אפשר למחוק ולסמן מחדש בכרטיס הגלאי.") }
      : f.picking ? { key: "mark", state: "now", title: t("סמן מלבן על התמונה"), help: t("סמן את האזור שבו המפלצות מופיעות. Esc מבטל.") }
      : { key: "mark", state: "now", title: t("סמן את אזור הציד"), help: t("מלבן סביב המקום שבו המפלצות מופיעות."), action: "mark" },
    watchStep(f),
  ];
}

// ---------- Page elements ----------

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};
const STEP_ICON = { share: "screen", map: "pin", mark: "ruler", watch: "eye" };
const OWL = { loading: "learning", blind: "idle" }; // the mascot has four moods
const ACTIONS = { share: [t("שתף מסך"), "screen"], pick: [t("בחר מפה"), "pin"], mark: [t("סמן אזור"), "plus"] };

/**
 * Draws the guide into `root`. Only a step that changed is drawn again, and it is marked "fresh",
 * so the eye is led to it; the steps as the page itself wrote them are taken over without a stir.
 * `act(name)` runs a step's button.
 */
export function drawGuide(root, list, act) {
  const keys = list.map((s) => JSON.stringify([s.key, s.state, s.title, s.help, s.action ?? "", s.mark ?? null]));
  const key = keys.join();
  if (root.dataset.key === key) return;
  const taken = root.dataset.key === undefined; // the page's own copy of the steps, from before the script ran
  root.dataset.key = key;
  list.forEach((s, i) => {
    const old = root.children[i];
    if (old?.dataset.key === keys[i]) return;
    // A known map shows its town's emblem in place of the tick.
    const badge = s.mark !== undefined ? el("span", { className: "step-badge town" }, emblem(s.mark, 30))
      : el("span", { className: "step-badge" }, icon(s.state === "done" ? "check" : s.state === "warn" ? "warn" : STEP_ICON[s.key], { size: 16 }));
    const text = el("div", { className: "step-text" },
      el("b", { textContent: s.title, dir: s.ltr ? "ltr" : "", lang: s.ltr ? "en" : "" }),
      el("span", { textContent: s.help }));
    const node = el("li", { className: `step ${s.state}${taken ? "" : " fresh"}` }, badge, text);
    node.dataset.step = s.key;
    node.dataset.key = keys[i];
    node.setAttribute("aria-current", s.state === "now" ? "step" : "false");
    if (s.action) {
      const [label, ico] = ACTIONS[s.action];
      node.append(el("button", { type: "button", className: s.state === "now" ? "primary small" : "small", onclick: () => act(s.action) }, icon(ico, { size: 15 }), label));
    }
    node.title = t`שלב ${i + 1} מתוך ${list.length}`;
    node.addEventListener("animationend", () => node.classList.remove("fresh"), { once: true }); // once: not again when the guide is hidden and shown
    if (old) old.replaceWith(node); else root.append(node);
  });
  while (root.children.length > list.length) root.lastChild.remove();
}

/** The status pill in the header: the mascot's mood, a dot and one short line. */
export function drawStatus(pill, owlNode, name, f) {
  const info = STAGES[name];
  const text = statusText(name, f);
  if (pill.dataset.text !== text) {
    pill.dataset.text = text;
    pill.dataset.tone = info.tone;
    pill.querySelector(".status-text").textContent = text;
  }
  const mood = OWL[name] ?? name;
  if (owlNode.dataset.state !== mood) owlNode.dataset.state = mood;
  // While the watch is on, the pill carries the emblem of the map's town.
  const slot = pill.querySelector(".status-mark");
  const mark = name === "watching" && f.map ? f.mark ?? "" : null;
  if (slot && slot.dataset.mark !== String(mark)) {
    slot.dataset.mark = String(mark);
    slot.replaceChildren(...(mark === null ? [] : [emblem(mark, 20)]));
  }
}
