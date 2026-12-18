// Screenshots around an alert: one at once, then one every `every` seconds
// for `duration` seconds. This file is the timing and the file names (no DOM);
// app.js takes the pictures and saves them.

// where: "log" (kept in the page's event log only), "folder" (a folder picked by the user) or "downloads".
export const SHOT_DEFAULTS = { on: true, every: 5, duration: 20, format: "jpeg", where: "log" };

export class ShotPlan {
  constructor(settings = {}) {
    this.settings = { ...SHOT_DEFAULTS, ...settings };
    this.until = -Infinity; // the running series ends here
    this.next = Infinity; // when the next picture is due
    this.series = 0;
    this.index = 0; // pictures taken in this series
  }

  get active() { return this.next <= this.until; }

  /** An alert happened. Starts a series, or makes the running one last longer. */
  trigger(now) {
    if (!this.settings.on) return;
    if (!this.active) {
      this.series += 1;
      this.index = 0;
      this.next = now;
    }
    this.until = now + this.settings.duration * 1000;
  }

  /** Call often (every frame). True when a picture should be taken now. */
  due(now) {
    if (!this.active || now < this.next) return false;
    const gap = Math.max(1, this.settings.every) * 1000;
    this.next = Math.max(this.next + gap, now + gap / 2); // keep the rhythm, but never burst after a pause
    this.index += 1;
    return true;
  }
}

/** A file name that sorts by time and is legal on Windows. */
export function shotName(date, map, index, format) {
  const two = (n) => String(n).padStart(2, "0");
  const day = `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
  const time = `${two(date.getHours())}-${two(date.getMinutes())}-${two(date.getSeconds())}`;
  const place = (map || "").replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40);
  return `${day}_${time}${place ? `_${place}` : ""}_${two(index)}.${format === "png" ? "png" : "jpg"}`;
}
