// Reads the map name off the shared screen (the title of the game's minimap,
// top left) and tells the page when the map changes. Browser only.
// The text reading is done by Tesseract.js, loaded from a CDN the first time
// it is needed (a few MB, then cached by the browser). Nothing is uploaded:
// the picture is read on this computer.
import { matchMap } from "./mapinfo.js";

const OCR_URL = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.esm.min.js";
export const AREA = { x: 0, y: 0, w: 0.42, h: 0.24 }; // where the minimap title is, as shares of the frame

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

  /** The text lines in the top-left part of the newest frame. */
  async read() {
    const p = this.engine.pixels(AREA);
    const zoom = Math.max(1, Math.min(3, Math.round(900 / p.w))); // small game text reads better enlarged
    this.crop.width = p.w * zoom;
    this.crop.height = p.h * zoom;
    const ctx = this.crop.getContext("2d");
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.engine.canvas, p.x, p.y, p.w, p.h, 0, 0, this.crop.width, this.crop.height);
    const worker = await ocrWorker();
    const { data } = await worker.recognize(this.crop);
    return data.text.split("\n").map((line) => line.trim()).filter(Boolean);
  }

  async tick() {
    if (!this.auto || this.busy || !this.engine.running || !this.engine.canvas.width) return;
    this.busy = true;
    try {
      if (!this.current) this.status("קורא את שם המפה מהמסך…");
      const [lines, maps] = await Promise.all([this.read(), this.data.maps()]);
      this.lastLines = lines;
      const hit = matchMap(lines, maps);
      if (!hit) {
        if (!this.current) this.status("לא זוהה שם מפה בפינה השמאלית העליונה. אפשר לבחור מפה ידנית.", true);
      } else if (hit.map.id !== this.current?.id) {
        // Two readings in a row must agree before the map is switched.
        if (this.candidate === hit.map.id) await this.set(hit.map, hit.same);
        else this.candidate = hit.map.id;
      }
    } catch (err) {
      this.status(`קריאת שם המפה נכשלה: ${err.message}`, true);
    } finally {
      this.busy = false;
    }
  }

  /** Switches to a map (found on screen, or picked by hand) and loads its monsters. */
  async set(map, same = 1) {
    this.candidate = null;
    this.current = map;
    this.status(`טוען את המפלצות של ${map.name}…`);
    try {
      const info = await this.data.load(map.id);
      if (this.current?.id !== map.id) return;
      this.dispatchEvent(new CustomEvent("map", { detail: { ...info, same } }));
    } catch (err) {
      this.current = null;
      this.status(`טעינת נתוני המפה נכשלה: ${err.message}`, true);
    }
  }

  /** Picks the map whose name is closest to what was typed. */
  async pick(text) {
    const hit = matchMap([text], await this.data.maps(), 0.6);
    if (!hit) return this.status(`לא נמצאה מפה בשם "${text}".`, true);
    await this.set(hit.map, hit.same);
  }

  clear() {
    this.current = this.candidate = null;
  }
}
