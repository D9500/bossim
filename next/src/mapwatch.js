// Reads the map name off the shared screen (the title of the game's minimap,
// top left) and tells the page when the map changes. Browser only.
// The text reading is done by Tesseract.js, loaded from a CDN the first time
// it is needed (a few MB, then cached by the browser). Nothing is uploaded:
// the picture is read on this computer.
import { matchMap } from "./mapinfo.js";
import { colorBox } from "./vision.js";
import { t } from "./i18n.js";

const OCR_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js";
export const AREA = { x: 0, y: 0, w: 0.42, h: 0.3 }; // where the minimap title is, as shares of the frame
export const LABEL_COLOR = [164, 187, 203]; // the pale blue box behind the street and map name

let workerReady = null;
function ocrWorker() {
  workerReady ??= import(OCR_URL)
    .then((mod) => (mod.createWorker ?? mod.default.createWorker)("eng"))
    .catch((err) => { workerReady = null; throw err; });
  return workerReady;
}

export class MapWatcher extends EventTarget {
  /** engine: the capture engine; data: a MapData. Fires "status" and "map". */
  constructor(engine, data, every = 4000) {
    super();
    Object.assign(this, { engine, data, every, auto: true, current: null, candidate: null, busy: false });
    this.crop = document.createElement("canvas");
    setInterval(() => this.tick(), every);
  }

  status(text, warn = false) {
    this.dispatchEvent(new CustomEvent("status", { detail: { text, warn } }));
  }

  /**
   * The text lines of the map label, in the top-left part of the newest frame.
   * The game writes the street and the map name in small white letters on a
   * pale blue box above the minimap. Reading the whole corner at once fails:
   * the window title, the minimap picture and the scenery around the box make
   * the reader drop those two small lines. So the box is found by its colour
   * and only the box is read, in a few renderings, until a map name comes out.
   */
  async read(maps = []) {
    const p = this.engine.pixels(AREA);
    const corner = this.engine.ctx.getImageData(p.x, p.y, p.w, p.h);
    const box = colorBox(corner, LABEL_COLOR);
    this.lastBox = box;
    const worker = await ocrWorker();
    const ctx = this.crop.getContext("2d", { willReadFrequently: true });
    const render = (src, zoom, look) => {
      this.crop.width = Math.round(src.w * zoom);
      this.crop.height = Math.round(src.h * zoom);
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(this.engine.canvas, p.x + src.x, p.y + src.y, src.w, src.h, 0, 0, this.crop.width, this.crop.height);
      if (!look) return;
      const img = ctx.getImageData(0, 0, this.crop.width, this.crop.height);
      for (let i = 0; i < img.data.length; i += 4) {
        const low = Math.min(img.data[i], img.data[i + 1], img.data[i + 2]);
        img.data[i] = img.data[i + 1] = img.data[i + 2] = look === "white" ? (low >= 215 ? 0 : 255) : 255 - low; // dark letters on white
      }
      ctx.putImageData(img, 0, 0);
    };
    const lines = async (mode) => {
      await worker.setParameters({ tessedit_pageseg_mode: mode });
      const { data } = await worker.recognize(this.crop);
      return data.text.split("\n").map((line) => line.trim()).filter(Boolean);
    };
    let last = [];
    if (box && box.w >= 40 && box.h >= 12) {
      // The map's icon is a square at the left end of the box: leave it out.
      const cut = Math.min(Math.round(box.h * 1.05), Math.round(box.w * 0.4));
      Object.assign(box, { x: box.x + cut, w: box.w - cut });
      const tall = 130 / box.h; // the size at which the two small lines read best
      for (const [zoom, look] of [[tall, "white"], [tall, "inverted"], [tall, null], [tall / 2, "white"], [tall * 1.5, "white"]]) {
        render(box, zoom, look);
        last = await lines("6"); // one block of text
        if (matchMap(last, maps)) return last;
      }
    }
    // No box found (another game, or a changed look): read the whole corner as before.
    render({ x: 0, y: 0, w: p.w, h: p.h }, Math.max(1, Math.min(3, Math.round(900 / p.w))), null);
    const whole = await lines("3");
    return matchMap(whole, maps) || !last.length ? whole : last;
  }

  async tick() {
    if (!this.auto || this.busy || !this.engine.running || !this.engine.canvas.width) return;
    this.busy = true;
    try {
      if (!this.current) this.status(t("קורא את שם המפה מהמסך…"));
      const maps = await this.data.maps();
      const lines = await this.read(maps);
      this.lastLines = lines;
      const hit = matchMap(lines, maps);
      if (!hit) {
        if (!this.current) {
          const seen = lines.join(" / ").slice(0, 60);
          this.status(t`${this.lastBox ? t("תיבת שם המפה נמצאה, אבל השם לא זוהה") : t("תיבת שם המפה לא נמצאה בפינה השמאלית העליונה")}${seen ? t` (נקרא: "${seen}")` : ""}. אפשר לבחור מפה ידנית.`, true);
        }
      } else if (hit.map.id !== this.current?.id) {
        // Two readings in a row must agree before the map is switched.
        if (this.candidate === hit.map.id) await this.set(hit.map, hit.same);
        else this.candidate = hit.map.id;
      }
    } catch (err) {
      this.status(t`קריאת שם המפה נכשלה: ${err.message}`, true);
    } finally {
      this.busy = false;
    }
  }

  /** Switches to a map (found on screen, or picked by hand) and loads its monsters. */
  async set(map, same = 1) {
    this.candidate = null;
    this.current = map;
    this.status(t`טוען את המפלצות של ${map.name}…`);
    try {
      const info = await this.data.load(map.id);
      if (this.current?.id !== map.id) return;
      this.dispatchEvent(new CustomEvent("map", { detail: { ...info, same } }));
    } catch (err) {
      this.current = null;
      this.status(t`טעינת נתוני המפה נכשלה: ${err.message}`, true);
    }
  }

  /** Picks the map whose name is closest to what was typed. */
  async pick(text) {
    const hit = matchMap([text], await this.data.maps(), 0.6);
    if (!hit) return this.status(t`לא נמצאה מפה בשם "${text}".`, true);
    await this.set(hit.map, hit.same);
  }

  clear() {
    this.current = this.candidate = null;
  }
}
