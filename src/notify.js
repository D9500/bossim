// Tells friends when an alert goes up: posts a message to a Discord
// channel through a webhook. The webhook address is typed into the page by
// the user and is kept only in this browser. No DOM here; `post` is passed in.
//
// To connect something else (a bot, another chat), listen on the page for the
// "bossim:count" event, or add a channel next to `discordBody`.
import { t } from "./i18n.js";

const WEBHOOK = /^https:\/\/(?:(?:canary|ptb)\.)?discord(?:app)?\.com\/api\/webhooks\/\d+\/[\w-]+$/;

export const DEFAULTS = { url: "", on: true, text: t("🚨 {boss} הופיע ב-{map}! {channel}"), here: false, quiet: 30, shots: true };
/** The default text of earlier versions, in both languages: a saved copy of it gives way to today's default. */
export const FORMER_TEXTS = ["🚨 {name}: מפלצת גדולה הופיעה ב-{map}!", "🚨 {name}: a big monster appeared in {map}!", "🚨 {boss} הופיע ב-{map}!", "🚨 {boss} appeared in {map}!"];

/** Only real Discord webhook addresses are accepted, so nothing is sent elsewhere. */
export const validWebhook = (url) => WEBHOOK.test((url ?? "").trim());

/**
 * Fills {boss}, {name}, {map}, {channel}, {count}, {time} in the message text.
 * {boss} is the boss that was found by its picture; an alert by size alone has
 * no name to give. {channel} is the world and channel ("Windia Ch.20"), or
 * nothing when the channel is not known.
 */
export function fill(text, event) {
  const values = { boss: event.boss || t("משהו גדול"), name: event.name, map: event.map || t("מפה לא מזוהה"), channel: event.channel ?? "", count: event.count, time: new Date(event.time).toLocaleTimeString(t("he-IL")) };
  return text.replace(/\{(boss|name|map|channel|count|time)\}/g, (_, key) => String(values[key] ?? "")).trim();
}

export function discordBody(settings, event) {
  const text = fill(settings.text || DEFAULTS.text, event).slice(0, 1900);
  return {
    username: "Bossim",
    content: settings.here ? `@here ${text}` : text,
    // Without this, text such as "@everyone" inside the message would ping the whole server.
    allowed_mentions: { parse: settings.here ? ["everyone"] : [] },
  };
}

export class Notifier {
  /** post(url, body, file?) -> { ok, status }. `file` is { blob, name } to attach, when there is one. */
  constructor(post, settings = {}) {
    this.post = post;
    this.settings = { ...DEFAULTS, ...settings, ...(FORMER_TEXTS.includes(settings.text) ? { text: DEFAULTS.text } : {}) };
    this.last = -Infinity;
  }

  /**
   * Sends one message. Returns "sent", or why not: "off", "no-address",
   * "quiet" (too soon after the last one), or "failed: ...".
   * `force` is for the test button: it skips the off switch and the quiet time.
   */
  async send(event, { force = false, now = Date.now() } = {}) {
    const s = this.settings;
    if (!force && !s.on) return "off";
    if (!validWebhook(s.url)) return "no-address";
    if (!force && now - this.last < s.quiet * 1000) return "quiet";
    if (!force) this.last = now; // a test message does not silence the real one after it
    try {
      const res = await this.post(s.url.trim(), discordBody(s, event));
      return res.ok ? "sent" : `failed: ${res.status}`;
    } catch (err) {
      return `failed: ${err.message}`;
    }
  }

  /**
   * Sends one screenshot as a message with the picture attached. These follow
   * the screenshot rhythm, not the quiet time, and never ping anyone.
   * Returns "sent", "off", "no-address" or "failed: ...".
   */
  async sendShot(shot, caption) {
    const s = this.settings;
    if (!s.on || !s.shots) return "off";
    if (!validWebhook(s.url)) return "no-address";
    try {
      const body = { username: "Bossim", content: caption.slice(0, 1900), allowed_mentions: { parse: [] } };
      const res = await this.post(s.url.trim(), body, shot);
      return res.ok ? "sent" : `failed: ${res.status}`;
    } catch (err) {
      return `failed: ${err.message}`;
    }
  }
}
