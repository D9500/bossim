// The boss card of the page: the live panel (on the page, and in the window on
// top of the game), the reading of the fight, the boss log, and the recording.
// What is worked out is in fight.js and damage.js; this file connects them to
// the page.
import { Fight, BossLog, Visits, Watch, clock } from "./fight.js";
import { FightReader, digitPictures, digitsOf } from "./damage.js";
import { getJson, loadImage, pixelsOf } from "./looks.js";
import { Floating, Panel } from "./overlay.js";
import { icon } from "./icons.js";
import { ChannelWatch, labelPictures, makeLabels } from "./channel.js";
import { locale, t } from "./i18n.js";

const DEMO_GONE = 2500; // on the demo screen the boss comes back every 24 seconds
const SHOWN = 120000; // how long the end of a fight stays on the panel
const RECORD_MS = 300000; // a recording is five minutes at most
const STRETCH = 250; // milliseconds between two drawings of the panel
const LOOK = 350; // milliseconds between two looks for the game's channel window

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter(Boolean)); return node; };
const percent = (v) => `${Math.round(v * 100)}%`;

/**
 * page: { engine, kept, get map (the map's info or null), get demo, get scale
 * (the size the game is drawn at), get art (whether pictures may be loaded) }
 */
export class BossDesk {
  constructor(page) {
    Object.assign(this, { page, fight: null, reader: null, watch: new Watch(), pictures: null, retry: 0, recorder: null, drawn: 0, stored: 0, demo: false, known: false, moving: false, since: null, looked: 0, channels: new ChannelWatch(), visits: new Visits() });
    this.log = new BossLog(page.kept);
    this.demoLog = new BossLog(); // what the demo screen shows is not kept
    this.channel = String(page.kept.get("channel") ?? "");
    this.world = String(page.kept.get("world") ?? "");
    const onChannel = (text) => this.setChannel(text);
    this.panel = new Panel(document, { onChannel });
    $("livePanel").replaceChildren(this.panel.root);
    this.floating = new Floating({ onChannel, onChange: () => this.floatState() });
    for (const id of ["floatOpen", "floatTop"]) {
      $(id).hidden = !Floating.supported;
      $(id).onclick = () => this.floating.toggle().catch((err) => { $("floatNote").textContent = t`החלון לא נפתח: ${err.message}`; });
    }
    $("bossCsv").onclick = () => this.download();
    $("bossClear").onclick = () => { if (this.book.rows.length && confirm(t("למחוק את כל השורות ביומן הבוסים? אי אפשר לשחזר אותן."))) { this.book.clear(); this.drawLog(); } };
    $("recOn").checked = Boolean(page.kept.get("record"));
    $("recOn").disabled = !("MediaRecorder" in globalThis);
    $("recOn").onchange = (e) => page.kept.set("record", e.target.checked);

    const { engine } = page;
    engine.addEventListener("frame", () => this.frame(Date.now()));
    engine.addEventListener("stop", () => this.stop(Date.now()));
    setInterval(() => this.draw(Date.now()), 1000); // frames do not come while nothing on the screen moves
    addEventListener("pagehide", () => this.close(Date.now()));
    this.floatState();
    this.drawLog();
    this.draw(Date.now());
  }

  get book() { return this.demo ? this.demoLog : this.log; }
  get mapName() { return this.page.map?.name ?? ""; }

  floatState() {
    const { open } = this.floating;
    $("floatOpen").lastChild.textContent = open ? t("סגור את החלון הצף") : t("פתח חלון צף מעל המשחק");
    $("floatTop").setAttribute("aria-pressed", String(open));
    $("floatNote").textContent = !Floating.supported ? t("חלון צף מעל המשחק אפשרי בדפדפנים Chrome ו-Edge במחשב.")
      : open ? t("גרור את החלון לפינה שלא מסתירה את אזור הציד ואת פס ה-MP. הוא נשאר מעל משחק בחלון, לא מעל מסך מלא בלעדי.")
        : t("פתח אותו לפני שהבוס מגיע: הדפדפן פותח חלון כזה רק בלחיצה שלך. כשהבוס יופיע הוא יהפוך לאדום ויתחיל טיימר.");
    this.draw(Date.now(), true);
  }

  /** Where the watch is, as friends read it: "Windia Ch.20", or "" when the channel is not known. */
  where() { return this.channel ? `${this.world ? `${this.world} ` : ""}Ch.${this.channel}` : ""; }

  /** `world`: the world's name when it was read from the game's window; typed by hand, the world stays. */
  setChannel(text, world = this.world) {
    if (world !== this.world) { this.world = world; this.page.kept.set("world", world); }
    const number = Math.floor(Number(text));
    const channel = number >= 1 && number <= 99 ? String(number) : "";
    const stale = !this.known && !this.moving; // what stood here was of another time, not of a watch on that channel
    Object.assign(this, { known: Boolean(channel), moving: false });
    if (channel === this.channel) return this.draw(Date.now(), true);
    const now = Date.now();
    // Typed after the boss came, the first channel belongs to this fight too; another channel is another watch.
    const first = !this.channel || stale;
    this.channel = channel;
    this.page.kept.set("channel", channel);
    if (first) {
      this.watch.channel = channel;
      if (this.fight) { this.fight.channel = channel; this.store(); }
    } else this.restart(now);
    this.draw(now, true);
  }

  /** The game's channel window, when it is open on the shared picture, tells the channel. */
  lookForChannel(now) {
    // While anything is shared, not only during a boss watch: the channel is picked on the login screen, before the map is known and the watch begins.
    if (now - this.looked < LOOK || !this.page.engine.running || this.demo) return;
    this.looked = now;
    let told = null;
    try { told = this.channels.push(this.page.engine.picture(), now); } catch (err) { console.error(err); }
    if (!told) return;
    if (told.sure) this.setChannel(told.number, told.world);
    else { Object.assign(this, { known: false, moving: true }); this.draw(now, true); } // another one was chosen: moved, or cancelled?
  }

  /** The pictures of the channel labels: they make the reading of the number surer. */
  async labels() {
    if (!this.page.art || this.labelled) return;
    this.labelled = true;
    try { this.channels.labels = makeLabels(await labelPictures({ json: getJson, image: loadImage, read: (image) => pixelsOf(image, 1) })); } catch { setTimeout(() => { this.labelled = false; }, 60000); }
  }

  /** The map was recognised, or changed. */
  mapChanged() {
    const now = Date.now();
    if (!this.watch.map) this.watch.map = this.mapName; // the watch began before its name was read
    else if (this.watch.map !== this.mapName) this.restart(now);
    if (this.mapName && this.page.map.mobs.some((m) => m.boss)) this.digits().then(() => this.labels());
    this.draw(now, true);
  }

  /** The pictures of the damage digits: asked for once, on the first map with a boss. */
  digits() {
    if (!this.page.art) return Promise.resolve(null);
    if (!this.pictures && Date.now() < this.retry) return Promise.resolve(null);
    this.pictures ??= digitPictures({ json: getJson, image: loadImage }).catch(() => { this.pictures = null; this.retry = Date.now() + 60000; return null; });
    this.pictures.then((list) => { this.ready = list; });
    return this.pictures;
  }

  /** Another map or channel: what was is closed, and the clock starts again. */
  restart(now) {
    this.close(now);
    this.visits.forget();
    this.fight = this.reader = null;
    if (this.watching) this.watch.start(now, this.mapName, this.channel);
    this.drawLog();
  }

  get watching() { return this.page.engine.running && this.page.engine.detectors.some((d) => d.type === "outlier"); }

  /** Writes down what there is. */
  store() {
    if (!this.fight) return;
    this.book.add(this.fight.entry());
    this.stored = Date.now();
    this.drawLog();
  }

  close(now) {
    if (this.fight && !this.fight.over) { this.fight.over = true; this.store(); }
    const row = this.watch.stop(now);
    if (row) { this.book.add(row); this.drawLog(); }
    this.record(false);
  }

  stop(now) {
    this.close(now);
    this.visits.forget();
    if (this.demo) { this.demo = false; this.fight = null; this.drawLog(); } // the real log again
    this.known = false; // the next share may be of another channel
    this.since = null;
    this.channels = Object.assign(new ChannelWatch(), { labels: this.channels.labels });
    this.draw(now, true);
  }

  /** How long a boss may be out of sight and still be the same one. On the demo screen every round is a new one. */
  get away() { return this.page.demo ? 0 : (this.page.engine.detectors.find((d) => d.type === "outlier")?.again ?? 5) * 60000; }

  /** Whether these bosses only came back into the picture: they were alerted about, were not away for long, and were not next to dead. */
  returned(bosses, now) { return !(this.fight?.beaten && bosses.some((b) => b.id === this.fight.boss.id)) && this.visits.known(bosses.map((b) => b.id), now, this.away); }

  /** A boss that was found by its picture came on screen, for the first time or again (`back`). */
  arrived(bosses, now, back = false) {
    const [seen] = bosses;
    this.visits.alerted(bosses.map((b) => b.id), now);
    const mob = this.page.map?.mobs.find((m) => m.id === seen.id);
    const boss = { id: seen.id, name: seen.name, hp: mob?.hp ?? 0 };
    if (back && this.fight?.boss.id === boss.id) Object.assign(this.fight, { over: false, last: now }); // it was hidden for a while
    else {
      this.store(); // what there was of the one before
      this.fight = new Fight({ boss, at: now, watch: this.watch.run(now), map: this.mapName, channel: this.channel, ...(this.demo ? { gone: DEMO_GONE } : {}) });
      this.reader = null;
    }
    this.watch.had = true;
    this.store();
    this.record(true);
    this.draw(now, true);
  }

  frame(now) {
    const { engine } = this.page;
    if (engine.running) this.since ??= now;
    if (this.demo !== Boolean(this.page.demo)) { this.demo = !this.demo; this.fight = null; this.drawLog(); }
    if (!this.watching) { if (this.watch.began !== null) this.close(now); } // the boss watch was deleted
    else if (this.watch.began === null) this.watch.start(now, this.mapName, this.channel);
    this.lookForChannel(now);
    // The screen went black, as it does on the way to another map or channel: whoever comes next is a new boss, also when the channel was not read.
    if (engine.detectors.some((d) => engine.results.get(d.id)?.dark)) this.visits.forget();
    this.visits.seen(engine.detectors.flatMap((d) => engine.results.get(d.id)?.here ?? []).map((b) => b.id), now, this.away);
    const { fight } = this;
    if (fight && !fight.over) {
      const here = engine.detectors.flatMap((d) => engine.results.get(d.id)?.here ?? []).find((b) => b.id === fight.boss.id);
      if (here) { fight.seen(now); this.at = here; }
      if (fight.here(now) && this.at) this.read(fight, now);
      if (fight.ended(now)) { this.store(); this.record(false); } else if (now - this.stored > 10000) this.store(); // a closed tab does not lose it
    }
    this.draw(now);
  }

  read(fight, now) {
    const scale = this.page.scale || 1;
    if (!this.reader || this.reader.scale !== scale || (!this.reader.digits && this.ready)) this.reader = new FightReader(this.ready ? digitsOf(this.ready, pixelsOf, scale) : null, scale);
    try { fight.add(now, this.reader.read(this.page.engine.picture(), this.at, now)); } catch (err) { console.error(err); } // the alert does not depend on this
  }

  state(now) {
    const running = this.watch.began !== null;
    const fight = this.fight && (!this.fight.over || now - this.fight.last < SHOWN) ? this.fight : null;
    const last = running && !fight ? this.book.before(now, this.mapName, this.channel) : null;
    const visits = this.since === null ? [] : this.book.rows.filter((r) => r.kind === "boss" && r.at >= this.since);
    return { now, running, run: this.watch.run(now), map: this.mapName, channel: this.channel, world: this.world, known: this.demo ? null : this.known, visits, fight, since: last ? now - last.at - last.stay : null };
  }

  draw(now, always = false) {
    if (!always && now - this.drawn < STRETCH) return;
    this.drawn = now;
    const state = this.state(now);
    if (!document.hidden || always) this.panel.update(state);
    this.floating.update(state);
  }

  drawLog() {
    const { rows } = this.book;
    const when = (ms) => new Date(ms).toLocaleString(locale, { day: "numeric", month: "numeric", hour: "2-digit", minute: "2-digit", second: "2-digit" });
    const place = (r) => [r.map || t("מפה לא מזוהה"), r.channel ? t`ערוץ ${r.channel}` : t("ערוץ לא צוין")];
    $("bossRows").replaceChildren(...rows.slice(0, 60).map((r) => {
      const [map, channel] = place(r);
      const where = el("span", {}, el("bdi", { textContent: map }), ` · ${channel}`);
      if (r.kind !== "boss") return el("li", { className: "br watch" }, el("div", { className: "br-top" }, el("b", { textContent: t`שמירה של ${clock(r.watch)} בלי בוס` }), el("time", { textContent: when(r.at) })), where);
      const before = this.book.before(r.at, r.map, r.channel);
      const facts = [
        t`הופיע אחרי ${clock(r.watch)} של ריצה`,
        t`נראה במשך ${clock(r.stay)}`,
        before && r.at - before.at < 43200000 ? t`${clock(r.at - before.at)} אחרי הקודם כאן` : "",
        r.left !== null && r.left !== undefined ? (r.by === "bar" ? t`נשארו ${percent(r.left)} מהחיים כשנראה לאחרונה` : t`נקרא נזק של ${percent(1 - r.left)} לפחות`) : "",
        r.mine ? t`שלך בערך ${percent(r.mine)} מהנזק שנקרא` : "",
      ].filter(Boolean);
      return el("li", { className: "br" }, el("div", { className: "br-top" }, el("b", {}, el("bdi", { textContent: r.boss })), el("time", { textContent: when(r.at) })), where, el("small", { textContent: facts.join(" · ") }));
    }));
    $("bossCsv").disabled = $("bossClear").disabled = !rows.length;
  }

  download() {
    const heads = [t("שעה"), t("מפה"), t("ערוץ"), t("בוס"), t("זמן ריצה עד להופעה"), t("זמן על המסך"), t("חיים מלאים"), t("חיים שנשארו"), t("החלק שלך בנזק שנקרא")];
    const link = el("a", { href: URL.createObjectURL(new Blob([this.book.csv(heads)], { type: "text/csv" })), download: `boss-log-${Date.now()}.csv` });
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
  }

  /** Records the shared picture while a fight goes on, when that was asked for. The file stays in this browser until it is saved by a click. */
  record(on) {
    if (!on) { if (this.recorder?.state === "recording") this.recorder.stop(); this.recorder = null; return; }
    if (this.recorder || !$("recOn").checked || this.page.demo || !this.page.engine.stream) return;
    try {
      const track = this.page.engine.stream.getVideoTracks()[0].clone(), parts = [];
      const type = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find((k) => MediaRecorder.isTypeSupported(k));
      const recorder = (this.recorder = new MediaRecorder(new MediaStream([track]), { mimeType: type, videoBitsPerSecond: 4000000 }));
      const end = setTimeout(() => recorder.state === "recording" && recorder.stop(), RECORD_MS);
      recorder.ondataavailable = (e) => e.data.size && parts.push(e.data);
      recorder.onstop = () => {
        clearTimeout(end);
        track.stop();
        if (!parts.length) return;
        if (this.video) URL.revokeObjectURL(this.video);
        const blob = new Blob(parts, { type: "video/webm" });
        this.video = URL.createObjectURL(blob);
        $("recLink").replaceChildren(el("a", { href: this.video, download: `boss-fight-${Date.now()}.webm` }, icon("download", { size: 14 }), t` שמור את הקלטת הקרב (${(blob.size / 1048576).toFixed(1)} MB)`));
      };
      recorder.start(2000);
      $("recLink").textContent = t("מקליט את הקרב…");
    } catch (err) {
      this.recorder = null;
      $("recLink").textContent = t`ההקלטה לא התחילה: ${err.message}`;
    }
  }
}
