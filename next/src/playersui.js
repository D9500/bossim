// The players log of the page: who is on the game's screen, when they came, and
// when they left; the whole screen, not only the area a boss is watched in
// (2026-12-21). The names are read off the picture on this computer and are
// kept only as long as the page is open.
import { Roster, nameTags } from "./players.js";
import { mapLabelShown } from "./vision.js";
import { readName } from "./ocr.js";
import { readTagFont } from "./namefont.js";
import { clock } from "./fight.js";
import { locale, t } from "./i18n.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => { const node = Object.assign(document.createElement(tag), props); node.append(...children.filter(Boolean)); return node; };
const REST = 250; // milliseconds between two readings of a name
const SCAN = 600; // milliseconds between two looks over the whole screen: a whole picture costs some 15 ms
const GAME = 5000; // how often it is checked that the picture is the game itself (not its login screen)
const SCREEN = "screen"; // the one roster: the whole screen

export class PlayersDesk {
  /** page: { engine, kept }; `heard(came, det)`: somebody came, or left. */
  constructor({ engine, kept, heard }) {
    Object.assign(this, { engine, heard, rosters: new Map(), reading: false, free: 0, was: "", scanned: 0, gameAt: 0, game: false });
    const card = $("playersCard");
    card.open = kept.get("playersOpen") !== false; // open, unless it was closed by hand: who is around is part of what a watch shows
    card.ontoggle = () => { kept.set("playersOpen", card.open); this.draw(true); };
    $("playersClear").onclick = () => { for (const r of this.rosters.values()) r.visits = r.visits.filter((v) => v.gone === null); this.draw(true); };
    engine.addEventListener("stop", () => { for (const r of this.rosters.values()) r.stop(); this.draw(true); });
    setInterval(() => this.draw(), 1000);
    this.draw(true);
  }

  roster(id) { if (!this.rosters.has(id)) this.rosters.set(id, new Roster()); return this.rosters.get(id); }

  /** Whether anybody was logged, here now or gone. */
  get any() { for (const r of this.rosters.values()) if (r.visits.length) return true; return false; }

  /** One check of a boss watch: now and then a look over the whole screen for the players' names. */
  check(det, result, now) {
    if (now - this.scanned < SCAN) return;
    this.scanned = now;
    const img = this.engine.picture(), roster = this.roster(SCREEN), unit = result.unit ?? 1;
    if (now - this.gameAt >= GAME) Object.assign(this, { game: mapLabelShown(img), gameAt: now });
    // Not the game (its login screen, say): nobody is seen, and whoever was here leaves in time.
    const tags = this.game ? nameTags(img, { x: 0, y: 0, w: img.width, h: img.height }, unit) : [];
    const { came, left } = roster.update(tags, now, unit);
    if (came.length) this.heard(true, det); else if (left.length) this.heard(false, det);
    if (came.length || left.length) this.draw(true);
    this.read(roster, now, unit);
  }

  async read(roster, now, unit) {
    if (this.reading || now < this.free) return;
    if (Math.abs(unit - 1) <= 0.05) { // the game at its own size: its letters are read off the pixels, every check, one player each time
      const one = roster.unread(now, Infinity);
      if (!one) return;
      const got = readTagFont(this.engine.picture(), one.tag, unit);
      if (got) { if (roster.heard(one, got.text, got.sure, true)) this.draw(true); } else one.reads += 1;
      return;
    }
    const one = roster.unread(now);
    if (!one) return;
    this.reading = true;
    try {
      const { text, sure } = await readName(this.engine.picture(), one.tag, unit);
      if (roster.heard(one, text, sure)) this.draw(true);
      this.free = Date.now() + REST;
    } catch { this.free = Date.now() + 30000; } // no reader (offline, say): the log goes on without names
    finally { this.reading = false; }
  }

  /** What stands over a player on the live picture: the name, once it was read. */
  nameOf(det, tag) {
    const at = this.engine.pixels(det.region), x = tag.x + at.x, y = tag.y + at.y;
    return this.rosters.get(SCREEN)?.people.find((p) => p.name && Math.abs(p.tag.y - y) <= 3 && Math.min(p.tag.x + p.tag.w, x + tag.w) > Math.max(p.tag.x, x))?.name ?? "";
  }

  draw(always = false) {
    const visits = [...this.rosters.values()].flatMap((r) => r.visits).sort((a, b) => b.at - a.at), here = visits.filter((v) => v.gone === null).length;
    const sum = visits.length ? t`${here} כאן עכשיו, ${visits.length} בסך הכול` : t("עוד לא הגיע אף אחד");
    if ($("playersNow").textContent !== sum) $("playersNow").textContent = sum;
    if (!$("playersCard").open || (!always && !here)) return;
    const time = (ms) => new Date(ms).toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
    $("playerRows").replaceChildren(...visits.slice(0, 100).map((v) => el("li", { className: v.gone === null ? "pr here" : "pr" },
      v.name ? el("b", {}, el("bdi", { textContent: v.name })) : el("span", { className: "pr-none", textContent: t("השם לא נקרא") }),
      el("span", { textContent: v.gone === null ? t("כאן עכשיו") : t`עזב ב-${time(v.gone)}` }),
      el("small", { textContent: t`הגיע ב-${time(v.at)} · ${clock((v.gone ?? v.last) - v.at)}` }))));
    $("playersClear").disabled = !visits.some((v) => v.gone !== null);
  }
}
