// Capture loop: takes a video stream (a shared screen), and a few times a
// second runs every detector on its region of the newest frame.
import { TYPES, Tracker } from "./detectors.js";
import { toGray } from "./vision.js";

const MAX_WIDTH = 1920;
const REST_MOST = 800; // milliseconds a rest of the reading lasts at most
const REST_APART = 2000; // and from the start of one rest to the next, at least

/** A part of a picture, as a picture of its own, with the gray one if that is known. */
export function cut(img, { x, y, w, h }) {
  const out = { width: w, height: h, data: new Uint8ClampedArray(w * h * 4) };
  if (img.gray) out.gray = { w, h, data: new Uint8Array(w * h) };
  for (let row = 0; row < h; row++) {
    const from = (y + row) * img.width + x;
    out.data.set(img.data.subarray(from * 4, (from + w) * 4), row * w * 4);
    if (img.gray) out.gray.data.set(img.gray.data.subarray(from, from + w), row * w);
  }
  return out;
}

export class Engine extends EventTarget {
  constructor() {
    super();
    this.canvas = document.createElement("canvas"); // the newest frame
    this.ctx = this.canvas.getContext("2d", { willReadFrequently: true });
    this.detectors = [];
    this.trackers = new Map(); // detector id -> Tracker
    this.memory = new Map(); // detector id -> anything a type keeps between frames
    this.results = new Map(); // detector id -> { value, boxes, region (pixels), ms }
    this.log = [];
    this.fps = 5;
    this.world = null; // what is known about the current map: { ref: {w,h}, refName }
    this.running = false;
    this.run = 0;
    this.restUntil = 0; // no frame is read before this moment (see rest)
    this.rested = -Infinity; // when the last rest began
  }

  async start(stream) {
    this.stop();
    const run = ++this.run;
    this.stream = stream;
    this.running = true;
    const track = stream.getVideoTracks()[0];
    track.addEventListener("ended", () => this.run === run && this.stop()); // "Stop sharing" in Chrome

    if ("MediaStreamTrackProcessor" in window) {
      // Frames arrive as events, not on a timer, so this keeps working while
      // the tab is in the background behind the game.
      const reader = new MediaStreamTrackProcessor({ track }).readable.getReader();
      this.reader = reader;
      (async () => {
        let next = 0; // when the next frame is due; keeps the average rate right
        while (this.run === run) {
          const { value: frame, done } = await reader.read();
          if (done) break;
          const now = performance.now();
          if (now >= next - 4 && now >= this.restUntil) {
            const gap = 1000 / this.fps;
            next = Math.max(next + gap, now - gap);
            try { this.process(frame, frame.displayWidth, frame.displayHeight); } catch (err) { console.error(err); }
          }
          frame.close();
        }
      })().catch((err) => this.run === run && console.error(err));
    } else {
      // Other browsers: slower in a background tab, but works.
      const video = document.createElement("video");
      video.muted = true;
      video.srcObject = stream;
      await video.play();
      this.timer = setInterval(() => {
        if (video.videoWidth && performance.now() >= this.restUntil) this.process(video, video.videoWidth, video.videoHeight);
      }, 1000 / this.fps);
    }
  }

  stop() {
    if (!this.running) return;
    this.run += 1;
    this.running = false;
    this.reader?.cancel().catch(() => {});
    this.reader = null;
    clearInterval(this.timer);
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.dispatchEvent(new Event("stop"));
  }

  /**
   * Leaves the main thread to the page for up to `ms` milliseconds: frames that arrive meanwhile are passed by,
   * as frames between two checks are. A check holds the thread for a tenth of a second and more, and a glide
   * of the page's parts that shares it with a check loses most of its frames. The reading comes first: a rest
   * is short, and after one, none is given for a while, whoever asks. `ms` 0 ends a rest.
   */
  rest(ms, now = performance.now()) {
    if (!(ms > 0)) return void (this.restUntil = 0);
    if (now - this.rested < REST_APART) return;
    this.rested = now;
    this.restUntil = now + Math.min(ms, REST_MOST);
  }

  addDetector(det) {
    this.detectors.push(det);
  }

  removeDetector(id) {
    this.detectors = this.detectors.filter((d) => d.id !== id);
    for (const map of [this.trackers, this.memory, this.results]) map.delete(id);
  }

  resetCounters() {
    this.trackers.clear();
    this.log = [];
  }

  /** A region (share of the frame) as whole pixels inside the frame. */
  pixels(region) {
    const { width: W, height: H } = this.canvas;
    const x = Math.min(W - 1, Math.max(0, Math.round(region.x * W)));
    const y = Math.min(H - 1, Math.max(0, Math.round(region.y * H)));
    return { x, y, w: Math.max(1, Math.min(W - x, Math.round(region.w * W))), h: Math.max(1, Math.min(H - y, Math.round(region.h * H))) };
  }

  process(source, width, height) {
    const started = performance.now();
    const scale = Math.min(1, MAX_WIDTH / width);
    this.frameScale = scale; // how much smaller than the shared picture the frame is read
    const W = Math.round(width * scale);
    const H = Math.round(height * scale);
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }
    this.ctx.drawImage(source, 0, 0, W, H);
    let whole = null; // the whole frame's pixels, read once, and only when a detector asks
    const frame = (this.picture = () => (whole ??= this.ctx.getImageData(0, 0, W, H))); // also for whoever listens to "frame"

    for (const det of this.detectors) {
      const t0 = performance.now();
      const region = this.pixels(det.region);
      let img; // read off the canvas once, and made gray once
      if (region.w === W && region.h === H) img = frame();
      else if (det.type === "outlier") { const all = frame(); all.gray ??= toGray(all); img = cut(all, region); }
      else img = whole ? cut(whole, region) : this.ctx.getImageData(region.x, region.y, region.w, region.h);
      if (!this.memory.has(det.id)) this.memory.set(det.id, {});
      const type = TYPES[det.type];
      const out = type.run(det, img, this.memory.get(det.id), Date.now(), this.world && { ...this.world, frameScale: scale, frame, at: { x: region.x, y: region.y } });
      const value = out.value;
      this.results.set(det.id, { ...out, region, ms: performance.now() - t0 });

      if (!this.trackers.has(det.id)) this.trackers.set(det.id, new Tracker(type.stableFrames, type.from ?? null));
      const change = this.trackers.get(det.id).push(type.key(det, value));
      if (change) {
        const entry = { time: new Date().toISOString(), id: det.id, name: det.name, type: det.type, sound: Boolean(det.sound), value, ...change };
        this.log.push(entry);
        this.dispatchEvent(new CustomEvent("change", { detail: entry }));
      }
    }
    const now = performance.now();
    this.dispatchEvent(new CustomEvent("frame", { detail: { width: W, height: H, ms: now - started, gap: this.lastFrame ? now - this.lastFrame : 0 } }));
    this.lastFrame = now;
  }
}
