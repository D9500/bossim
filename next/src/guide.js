// Where things stand on the way to a working watch, and what to do next.
// stage() and steps() turn plain facts into the state the page shows (tests
// use them); the rest draws the status pill and the four-step guide.
import { icon } from "./icons.js";
import { emblem } from "./towns.js";
import { dims } from "./mapcard.js";

/** How many moving things the size detector wants to see before it knows the regular size (LEARN in detectors.js). */
export const LEARN = 40;

/**
 * Facts: { sharing, demo, picking, map, mark, mapAuto, mapWarn, outliers,
 * others, seen, need, bar, alert }.
 *   map: the current map's name, or null; mark: its town; mapAuto: the name is read off the
 *   screen (false: picked by hand); mapWarn: reading it failed;
 *   outliers / others: how many size detectors / other detectors there are;
 *   seen of need: how far the size detector is in learning the regular size;
 *   bar: { w, h }, the on-screen size from which a thing is counted.
 */
export function stage(f) {
  if (f.alert) return "alert";
  if (!f.sharing) return "idle";
  if (!f.outliers && !f.others) return "mark";
  if (f.outliers && f.seen < f.need) return "learning";
  return "watching";
}

export const STAGES = {
  idle: { tone: "idle", text: "המסך לא משותף" },
  mark: { tone: "brand", text: "מחכה לסימון אזור" },
  learning: { tone: "learn", text: "לומד את הגודל הרגיל" },
  watching: { tone: "ok", text: "שומר על המפה" },
  alert: { tone: "alert", text: "מפלצת גדולה הופיעה!" },
};

/** The four steps, each { key, state, title, help, action? }. state: done | now | busy | warn | todo. */
export function steps(f) {
  const learned = f.outliers > 0 && f.seen >= f.need;
  return [
    f.sharing
      ? { key: "share", state: "done", title: f.demo ? "מסך ההדגמה פועל" : "המסך משותף", help: "התמונה נקראת במחשב הזה בלבד." }
      : { key: "share", state: "now", title: "שתף את חלון המשחק", help: "התמונה נקראת במחשב הזה בלבד, דבר לא נשלח.", action: "share" },
    !f.sharing ? { key: "map", state: "todo", title: "זיהוי המפה", help: "שם המפה נקרא מהמסך." }
      : f.map ? { key: "map", state: "done", title: f.map, ltr: true, help: "המפלצות והגדלים שלהן נטענו.", mark: f.mark ?? "" }
      : f.mapAuto === false ? { key: "map", state: "warn", title: "הזיהוי האוטומטי כבוי", help: "בחר מפה ידנית, או הפעל שוב את הזיהוי בכרטיס המפה.", action: "pick" }
      : f.mapWarn ? { key: "map", state: "warn", title: "המפה לא זוהתה", help: "אפשר לבחור אותה ידנית. גם בלי מפה, הגודל הרגיל נלמד מהמסך.", action: "pick" }
      : { key: "map", state: "busy", title: "מזהה את המפה…", help: "קורא את השם מהפינה השמאלית העליונה." },
    !f.sharing ? { key: "mark", state: "todo", title: "סימון אזור הציד", help: "מלבן סביב המקום שבו המפלצות מופיעות." }
      : f.outliers ? { key: "mark", state: "done", title: "האזור מסומן", help: "אפשר למחוק ולסמן מחדש בכרטיס הגלאי." }
      : f.picking ? { key: "mark", state: "now", title: "גרור מלבן על התמונה", help: "סמן את האזור שבו המפלצות מופיעות. Esc מבטל." }
      : { key: "mark", state: "now", title: "סמן את אזור הציד", help: "מלבן סביב המקום שבו המפלצות מופיעות.", action: "mark" },
    !f.sharing || !f.outliers ? { key: "learn", state: "todo", title: "לימוד ושמירה", help: "קודם נלמד הגודל הרגיל, ואז מתחילה השמירה." }
      : learned ? { key: "learn", state: "done", title: "שומר", help: f.bar ? `נספר כל מה שגדול מ-${dims(f.bar.w, f.bar.h)} פיקסלים על המסך.` : "חריג גודל ייספר ברגע שיופיע." }
      : { key: "learn", state: "busy", title: "לומד את הגודל הרגיל", help: "עד שהלימוד מסתיים לא נספר דבר.", progress: [f.seen, f.need] },
  ];
}

// ---------- Page elements ----------

const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children.filter((c) => c !== null && c !== undefined && c !== false));
  return node;
};
const STEP_ICON = { share: "screen", map: "pin", mark: "ruler", learn: "eye" };
const ACTIONS = { share: ["שתף מסך", "screen"], pick: ["בחר מפה", "pin"], mark: ["סמן אזור", "plus"] };

/**
 * Draws the guide into `root`. Rebuilt only when a step changed; the learning
 * bar moves without a rebuild. `act(name)` runs a step's button.
 */
export function drawGuide(root, list, act) {
  const key = JSON.stringify(list.map((s) => [s.key, s.state, s.title, s.help, s.action ?? "", s.mark ?? null]));
  if (root.dataset.key !== key) {
    root.dataset.key = key;
    root.replaceChildren(...list.map((s, i) => {
      // A known map shows its town's emblem in place of the tick.
      const badge = s.mark !== undefined ? el("span", { className: "step-badge town" }, emblem(s.mark, 30))
        : el("span", { className: "step-badge" }, icon(s.state === "done" ? "check" : s.state === "warn" ? "warn" : STEP_ICON[s.key], { size: 16 }));
      const text = el("div", { className: "step-text" },
        el("b", { textContent: s.title, dir: s.ltr ? "ltr" : "" }),
        el("span", { textContent: s.help }));
      if (s.progress) text.append(el("span", { className: "bar", role: "progressbar", ariaLabel: "התקדמות הלימוד", ariaValueMin: "0" }, el("i")));
      const node = el("li", { className: `step ${s.state}` }, badge, text);
      node.dataset.step = s.key;
      node.setAttribute("aria-current", s.state === "now" ? "step" : "false");
      if (s.action) {
        const [label, ico] = ACTIONS[s.action];
        node.append(el("button", { type: "button", className: s.state === "now" ? "primary small" : "small", onclick: () => act(s.action) }, icon(ico, { size: 15 }), label));
      }
      node.title = `שלב ${i + 1} מתוך ${list.length}`;
      return node;
    }));
  }
  const learning = list.find((s) => s.progress);
  const bar = root.querySelector(".bar");
  if (learning && bar) {
    const [seen, need] = learning.progress;
    bar.firstChild.style.inlineSize = `${Math.min(100, Math.round((seen / need) * 100))}%`;
    bar.ariaValueMax = String(need);
    bar.ariaValueNow = String(Math.min(seen, need));
  }
}

/** The status pill in the header: the mascot's mood, a dot and one short line. */
export function drawStatus(pill, owlNode, name, f) {
  const info = STAGES[name];
  const detail = name === "learning" ? ` ${Math.min(f.seen, f.need)}/${f.need}` : name === "watching" && f.map ? `: ${f.map}` : "";
  const text = info.text + detail;
  if (pill.dataset.text !== text) {
    pill.dataset.text = text;
    pill.dataset.tone = info.tone;
    pill.querySelector(".status-text").textContent = text;
  }
  if (owlNode.dataset.state !== name) owlNode.dataset.state = name;
  // While the watch is on, the pill carries the emblem of the map's town.
  const slot = pill.querySelector(".status-mark");
  const mark = name === "watching" && f.map ? f.mark ?? "" : null;
  if (slot && slot.dataset.mark !== String(mark)) {
    slot.dataset.mark = String(mark);
    slot.replaceChildren(...(mark === null ? [] : [emblem(mark, 20)]));
  }
}
