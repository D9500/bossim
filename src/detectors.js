// Detector types and the counting rules. No DOM.
// A detector looks at one region of the frame and returns one number.
// To teach the system something new, add a type here: nothing else changes.
import { changeRatio, colorRatio, dilate, findBlobs, findMatches, findSprite, hasNameTag, shrink, toGray } from "./vision.js";
import { t } from "./i18n.js";

const LEARN = 40; // moving things to see before "usual size" is known, and before anything is counted by size
const FIT = 0.85; // a thing at least this share of a known boss's size, in width and in height, is taken for that boss
const FIT_FRAMES = 8; // …once it has stayed that big for this many checks in a row (1.6 seconds at 5 checks a second)
const TWICE_MS = 2000; // a boss counts once its picture was found twice within this long: one sighting could be a fluke
const NEAR_MS = 3000; // for this long after a sighting, the boss is looked for around the same place first
// …and there less of its picture is enough: something may be standing in front
// of it. On the game's real pictures a wrong place reaches a share of 0.31 at
// most, with its weakest brightness group at 0.2 (measured over a busy scene).
const AGAIN = { need: 0.45, each: 0.3, quick: 0.35, max: 1 };
// A first look needs more: 0.56 of the picture. A fifth of a boss may be hidden
// then; the most that anything else reached in the measurements was 0.42.
const FIRST = { need: 0.56, max: 1 };
const SWEEP_MS = 9; // how long one check may spend looking for bosses all over the picture
const NAME_MS = 6; // …and asking which regular monsters stand in the moving things
const FOLLOW_MS = 8; // …and following the regular monsters it knows
const ASK_AGAIN = 2500; // a still thing that had no monster in it is asked about again after this long
const CROWD_MS = 800; // a thing with a known monster in it may hold one more: looked into this often, not on every check
const FOLLOW = 32; // pixels a regular monster may have moved since the check before
const TRIED = 60; // things of a monster's size to try the pictures on, with none found, before saying so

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

/** The value below which `share` of the numbers fall. */
const quantile = (list, share) => [...list].sort((a, b) => a - b)[Math.min(list.length - 1, Math.floor(list.length * share))];

/**
 * How much bigger the game is drawn on screen than its own pixels, worked out
 * from what is seen: every moving thing whose shape fits one of the map's
 * monsters "votes" for the enlargement that would explain it. The value most
 * votes agree on wins. Returns null until enough votes agree.
 */
export function gameScale(votes) {
  if (votes.length < 30) return null;
  const bins = new Map();
  for (const v of votes) bins.set(Math.round(v * 10), (bins.get(Math.round(v * 10)) ?? 0) + 1);
  let top = null;
  for (const bin of bins.keys()) {
    const near = (bins.get(bin - 1) ?? 0) + bins.get(bin) + (bins.get(bin + 1) ?? 0);
    if (!top || near > top.near) top = { bin, near };
  }
  if (top.near < 25 || top.near < votes.length * 0.3) return null;
  const close = votes.filter((v) => Math.abs(v * 10 - top.bin) <= 1.5);
  return close.reduce((a, b) => a + b, 0) / close.length;
}

const clock = globalThis.performance ?? Date;
/** A name in the game's own language, kept in one piece inside a line written right to left. */
const ltr = (text) => `\u2066${text}\u2069`;
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/**
 * Looks for the map's bosses by their pictures, anywhere in `frame`: the whole
 * shared picture, not only the marked area (a boss is too important to miss
 * because a corner of it sticks out of the area).
 * `world.looks[id].sprites` are the pictures, ready for findSprite (see
 * looks.js). A check goes through a few of them, all of them within a second
 * or two; a boss that was found is then followed around the place it was seen
 * at, with every picture.
 * Returns { found, watched }. `found`: the bosses seen in this check, each
 * { id, name, x, y, w, h, share, sure }; `sure` from the second sighting
 * within TWICE_MS. `watched`: the bosses that have pictures to go by.
 */
export function seekBosses(frame, world, memory, now) {
  const found = [], watched = [];
  const until = clock.now() + SWEEP_MS;
  memory.boss ??= {};
  for (const boss of world?.bosses ?? []) {
    const sprites = world.looks?.[boss.id]?.sprites;
    if (!sprites?.length) continue;
    watched.push(boss);
    const state = (memory.boss[boss.id] ??= { at: null, seen: [], next: 0 });
    let hit = null, which = 0;
    if (state.at && now - state.at.time < NEAR_MS) {
      const middle = state.at.x + state.at.w / 2, feet = state.at.y + state.at.h; // the feet stay put while the picture changes size
      for (let n = 0; n < sprites.length; n++) {
        const i = (state.at.which + n) % sprites.length; // the picture that fitted last time first
        const x = middle - sprites[i].w / 2, y = feet - sprites[i].h;
        const got = findSprite(frame, sprites[i], { area: { x0: x - 56, y0: y - 56, x1: x + 56, y1: y + 56 }, ...AGAIN })[0];
        if (got && (!hit || got.share > hit.share)) [hit, which] = [got, i];
        if (hit && hit.share >= 0.8) break;
      }
    }
    if (!hit) {
      let looked = 0;
      while (looked < sprites.length && (looked < 2 || clock.now() < until)) {
        which = (state.next + looked) % sprites.length;
        const got = findSprite(frame, sprites[which], FIRST)[0];
        looked += 1;
        if (got) { hit = got; break; }
      }
      state.next = (state.next + looked) % sprites.length;
    }
    state.seen = state.seen.filter((time) => now - time < TWICE_MS);
    if (!hit) continue;
    state.at = { x: hit.x, y: hit.y, w: hit.w, h: hit.h, time: now, which };
    state.seen.push(now);
    found.push({ id: boss.id, name: boss.name ?? "", x: hit.x, y: hit.y, w: hit.w, h: hit.h, share: hit.share, sure: state.seen.length >= 2 });
  }
  return { found, watched };
}

/** The map's regular monsters that have pictures to go by: [{ id, name, w, h, sprites }]. */
const kindsOf = (world) => (world?.mobs ?? []).map((m) => ({ ...m, name: m.name ?? "", sprites: world.looks?.[m.id]?.sprites ?? [] })).filter((kind) => kind.sprites.length);
/** Two frames around the same monster: their middles are less than half a monster apart. */
const sameOne = (a, b) => Math.abs(a.x + a.w / 2 - b.x - b.w / 2) < Math.min(a.w, b.w) * 0.5 && Math.abs(a.y + a.h / 2 - b.y - b.h / 2) < Math.min(a.h, b.h) * 0.5;

/**
 * Follows the regular monsters that were found before (memory.mobs, in the
 * coordinates of `frame`): each is looked for around where it stood. The
 * picture that fitted last is tried first, then the one that came after it
 * the last time (an animation goes round), then the others. One that is not
 * found stays for a moment (something may be in front of it) and is dropped
 * after that. A check has FOLLOW_MS for this: the monsters it did not get to
 * stay as they are, and go first in the next check.
 */
function followMobs(frame, world, memory, now) {
  const kinds = kindsOf(world);
  const list = memory.mobs ?? [];
  const after = (memory.after ??= {}); // "kind:picture" -> the picture that fitted next
  const until = clock.now() + FOLLOW_MS;
  const kept = [];
  let done = 0;
  for (; done < list.length; done++) {
    if (done >= 2 && clock.now() > until) break;
    const m = list[done];
    const kind = kinds.find((k) => k.id === m.kind);
    if (!kind) continue;
    const middle = m.x + m.w / 2, feet = m.y + m.h; // the feet stay put while the picture changes size
    const order = [m.which];
    const guess = after[`${m.kind}:${m.which}`];
    if (guess !== undefined && guess !== m.which) order.push(guess);
    for (let n = 1; n < kind.sprites.length; n++) {
      const i = (m.which + n) % kind.sprites.length;
      if (i !== guess) order.push(i);
    }
    let hit = null, which = m.which;
    for (const i of order) {
      const sprite = kind.sprites[i];
      if (!sprite) continue;
      const x = middle - sprite.w / 2, y = feet - sprite.h;
      // Of two that stand close, the one nobody follows yet.
      hit = findSprite(frame, sprite, { area: { x0: x - FOLLOW, y0: y - FOLLOW, x1: x + FOLLOW, y1: y + FOLLOW }, max: 2, places: 3 }).find((got) => !kept.some((o) => sameOne(o, got))) ?? null;
      if (hit) { which = i; break; }
    }
    if (hit) {
      if (which !== m.which) after[`${m.kind}:${m.which}`] = which;
      kept.push({ kind: m.kind, name: m.name, x: hit.x, y: hit.y, w: hit.w, h: hit.h, which, time: now });
    } else if (now - m.time < 1200 && !kept.some((o) => sameOne(o, m))) kept.push(m);
  }
  const waiting = list.slice(done).filter((m) => now - m.time < 1200 && kinds.some((k) => k.id === m.kind));
  memory.mobs = [...waiting, ...kept];
}

/**
 * Asks which regular monsters stand in the moving things that are not
 * explained yet. `things` are in small-picture units (times `f` = frame
 * pixels), `at` is where the marked area sits in `frame`. A check has time for
 * a few things, so each gets its turn over a few checks; a thing that stands
 * still and had no monster in it is left alone for a while, and so is one
 * that already has a known monster in it. What is found joins memory.mobs.
 * Returns { fresh, missed }: how many monsters were found now, and how many
 * things of a monster's size had no monster in them.
 */
function askThings(frame, at, things, f, world, memory, now, made) {
  const kinds = kindsOf(world);
  let fresh = 0, missed = 0;
  if (!kinds.length || !things.length) return { fresh, missed };
  const until = clock.now() + NAME_MS;
  const pad = 2 * f + 4; // a thing's frame is known to a few pixels only
  const asked = (memory.asked ??= new Map()); // where a thing with no monster in it stood -> when it was asked about
  for (const [key, time] of asked) if (now - time >= ASK_AGAIN) asked.delete(key);
  const first = (memory.turn = ((memory.turn ?? 0) + 1) % things.length);
  let looked = 0;
  for (let n = 0; n < things.length && memory.mobs.length < 60; n++) {
    if (looked > 0 && clock.now() > until) break;
    const b = things[(first + n) % things.length];
    const box = { x: at.x + b.x * f, y: at.y + b.y * f, w: b.w * f, h: b.h * f };
    const known = () => memory.mobs.filter((m) => overlap(m, box));
    const explained = (inside) => inside.reduce((sum, m) => sum + m.w * m.h, 0) >= box.w * box.h * 0.5;
    const inside = known();
    if (explained(inside)) continue; // the monsters in it are known
    const key = `${b.x >> 1},${b.y >> 1},${b.w >> 1},${b.h >> 1}`;
    if (asked.has(key)) continue; // it has not moved, and it was no monster a moment ago
    if (inside.length) {
      if (now - (memory.crowd ?? -Infinity) < CROWD_MS) continue;
      memory.crowd = now;
    }
    looked += 1;
    let got = 0;
    search: for (const kind of kinds) {
      for (let which = 0; which < kind.sprites.length; which++) {
        const sprite = kind.sprites[which];
        if (sprite.w > box.w * 3 || sprite.h > box.h * 3) continue; // far too small a thing to be this monster
        const area = {
          x0: Math.min(box.x, box.x + box.w - sprite.w) - pad, x1: Math.max(box.x, box.x + box.w - sprite.w) + pad,
          y0: Math.min(box.y, box.y + box.h - sprite.h) - pad, y1: Math.max(box.y, box.y + box.h - sprite.h) + pad,
        };
        let more = 0;
        for (const hit of findSprite(frame, sprite, { area, max: 3, places: 4 })) {
          if (memory.mobs.some((m) => sameOne(m, hit))) continue;
          memory.mobs.push({ kind: kind.id, name: kind.name, x: hit.x, y: hit.y, w: hit.w, h: hit.h, which, time: now });
          more += 1;
        }
        got += more;
        if (more && explained(known())) break search; // what was found accounts for the thing
      }
    }
    fresh += got;
    if (!got) asked.set(key, now);
    const sized = kinds.some((m) => b.rw >= m.w * made * 0.6 && b.rw <= m.w * made * 1.8 && b.rh >= m.h * made * 0.6 && b.rh <= m.h * made * 1.8);
    if (!got && !inside.length && sized) missed += 1;
  }
  return { fresh, missed };
}

/**
 * Boss watch. It alerts on one thing only: a boss of the current map whose own
 * picture is found on the shared screen ("verified"). Size alone does not
 * alert: on a busy map, a few regular monsters with damage numbers over them
 * are as big as a boss, and that is not a boss.
 *  - The map's bosses are looked for by their pictures (seekBosses) all over
 *    the shared picture, on every check, whatever else is going on: this needs
 *    no learning, and it keeps working while the picture scrolls.
 *  - Inside the marked area the still background is learned, and what differs
 *    from it is a "thing". Things with a name tag are players: left alone, and
 *    reported as `players`. In the others the map's regular monsters are
 *    looked for by their pictures, and then followed (`mobs`: their frames,
 *    `named`: how many of each); that also shows whether the pictures fit
 *    this screen at all (`fits`). They never alert.
 *  - `det.bySize` (off unless the user switches it on) adds the older rule,
 *    which counts without any picture: a thing bigger than the regular ones by
 *    `percent` or more, in both width and height (two regular ones side by
 *    side are wide, not tall, so they do not count). "Regular" is the bigger
 *    of two references: the largest regular monster of the map (`world.ref`,
 *    in game pixels) times how much the game is enlarged on screen (see
 *    gameScale), and the size that 90% of the things seen here stay under.
 *    Nothing is counted by size before the second one is known. A boss the map
 *    is known to have is counted by its own size as well: see FIT in the code.
 * The value is how many counted things are on screen now; it stays for `hold`
 * seconds after the last sighting, so one that is hidden for a moment is not
 * counted twice. `watch` says what the alert goes by: "picture", "size",
 * "both", "loading" (the pictures are on their way) or "none"; `why` says
 * why there is no picture to go by: "map" (the map is not known), "boss" (it
 * has no boss), "off" (the user switched its boss off), "art" (pictures are
 * switched off on the page), "picture" (the boss has none). `cost` says how
 * long the search for the boss, the following of known monsters and the asking
 * about new things took in this check, in milliseconds.
 */
TYPES.outlier = {
  label: t("התראת בוס"),
  about: t("מתריע כשהבוס של המפה מופיע, אחרי אימות לפי התמונה שלו. מפלצות רגילות מזוהות ולא מפעילות התראה"),
  unit: "",
  counts: true,
  countLabel: t("התראות שנספרו"),
  stableFrames: 3,
  from: 0, // a boss that is already there when the watch begins is an alert too
  defaults: { percent: 20, scale: 1, hold: 8, sound: true, ignorePlayers: true, playerSound: true, bySize: false },
  run(det, img, memory, now = Date.now(), world = null) {
    const frame = world?.frame?.() ?? img; // the whole shared picture, when the engine hands it over
    const at = world?.frame && world.at ? world.at : { x: 0, y: 0 }; // where the marked area is in it
    const bySize = Boolean(det.bySize);
    const held = () => (now - (memory.lastSeen ?? -Infinity) < det.hold * 1000 ? memory.held : 0);
    const made = world?.lookScale ?? 1; // the enlargement the pictures were prepared for
    const mapId = world?.mapId ?? null;
    if (!memory.pic || memory.pic.scale !== made || memory.pic.map !== mapId) Object.assign(memory, { pic: { scale: made, map: mapId, tried: 0, known: 0 }, mobs: [], after: {}, asked: new Map() });

    // The bosses, by their pictures. Only one that was found twice in a row counts.
    const cost = { seek: clock.now(), follow: 0, ask: 0 }; // milliseconds each part of this check took
    const { found, watched } = seekBosses(frame, world, memory, now);
    cost.seek = clock.now() - cost.seek;
    cost.follow = clock.now();
    followMobs(frame, world, memory, now);
    cost.follow = clock.now() - cost.follow;
    const sure = found.filter((b) => b.sure);
    memory.mobs = memory.mobs.filter((m) => !sure.some((b) => overlap(b, { x: m.x + m.w / 2, y: m.y + m.h / 2, w: 0, h: 0 }))); // nothing "regular" inside a boss
    const sureBoxes = sure.map((b) => ({ x: b.x - at.x, y: b.y - at.y, w: b.w, h: b.h, name: b.name }));
    const all = world?.bosses ?? [];
    const pending = all.filter((m) => world.looks?.[m.id]?.state === "loading");
    const blind = all.filter((m) => !watched.includes(m) && !pending.includes(m)); // no picture to go by
    const watch = watched.length ? (bySize ? "both" : "picture") : bySize ? "size" : pending.length ? "loading" : "none";
    const why = watched.length ? null : !world ? "map" : !all.length ? (world.muted?.length ? "off" : "boss") : pending.length ? "loading" : world.looksOff ? "art" : "picture";
    const names = (list) => list.map((m) => ltr(m.name ?? "")).join(", ");
    const lines = [];
    if (sure.length) lines.push(t`על המסך עכשיו, מאומת לפי התמונה: ${sure.map((b) => ltr(`${b.name} ${Math.round(b.share * 100)}%`)).join(", ")}`);
    else if (watched.length) lines.push(t`מחפש לפי התמונה: ${names(watched)}`);
    if (pending.length) lines.push(t`טוען את התמונות של ${names(pending)}`);
    if (blind.length) {
      lines.push(world.looksOff ? t("הצגת התמונות כבויה בהגדרות התצוגה, ולכן אין זיהוי לפי תמונה")
        : bySize ? t`אין תמונה של ${names(blind)}, הוא נספר לפי גודל בלבד` : t`אין תמונה של ${names(blind)}, ולכן אין עליו התראה`);
    }
    if (!all.length) {
      lines.push(!world ? t("המפה לא ידועה, ולכן אין בוס לחפש")
        : world.muted?.length ? t`ההתראה על ${world.muted.map(ltr).join(", ")} כבויה לפי בחירתך`
        : t("אין בוס במפה הזאת לפי נתוני המשחק, ולכן אין על מה להתריע"));
    }
    const hasLooks = kindsOf(world).length > 0;
    /** Every way out of this check: what is counted, and what is said about it. `big`: things counted by size. */
    const answer = (big, more, rest = {}) => {
      const extra = big.filter((g) => !sureBoxes.some((b) => overlap(g, b))); // a boss counted both ways is one boss
      const count = sure.length + extra.length;
      if (!held() || !memory.seenBosses) memory.seenBosses = []; // a new appearance: nobody was seen in it yet
      if (count) {
        memory.held = Math.max(count, held());
        memory.lastSeen = now;
        for (const b of sure) if (!memory.seenBosses.some((o) => o.id === b.id)) memory.seenBosses.push({ id: b.id, name: b.name });
      }
      // The regular monsters that are followed now. Enough of them found: the pictures fit this screen.
      const tally = new Map();
      for (const m of memory.mobs) tally.set(m.name, (tally.get(m.name) ?? 0) + 1);
      const named = [...tally].map(([name, count]) => ({ name, count }));
      const fits = !hasLooks ? null : memory.pic.known >= 3 ? true : memory.pic.tried >= TRIED ? false : null;
      const regular = named.length ? t`מפלצות רגילות שזוהו עכשיו: ${named.map((m) => ltr(`${m.name} ×${m.count}`)).join(", ")}`
        : fits === false ? t("אף מפלצת לא זוהתה כאן לפי תמונה. אם יש מפלצות על המסך, המשחק כנראה מוצג בגודל אחר, ואז גם הבוס לא יזוהה") : "";
      return {
        value: held(), boxes: [...sureBoxes, ...extra], bosses: [...memory.seenBosses],
        mobs: memory.mobs.map((m) => ({ x: m.x - at.x, y: m.y - at.y, w: m.w, h: m.h, name: m.name })), named, fits,
        watch, why, cost, info: [...lines, regular, ...more].filter(Boolean).join(". "), ...rest,
      };
    };

    const full = toGray(img);
    const f = Math.max(1, Math.ceil(Math.max(full.w, full.h) / 320)); // work on a small copy: faster, less noise
    const g = shrink(full, f);
    const n = g.data.length;
    if (!memory.bg || memory.bg.length !== n) {
      Object.assign(memory, { bg: Float32Array.from(g.data), sizes: [], votes: [], fit: null });
      return answer([], [t("לומד את הרקע")]);
    }
    const bg = memory.bg;
    const mask = new Uint8Array(n);
    let moving = 0;
    for (let i = 0; i < n; i++) if (Math.abs(g.data[i] - bg[i]) > 28) { mask[i] = 1; moving++; }
    const blobs = moving > n * 0.4 ? [] : findBlobs(dilate(mask, g.w, g.h), g.w, g.h, Math.max(6, n * 0.0004));
    // Real size in frame pixels: the join step grew every side by one small pixel.
    for (const b of blobs) Object.assign(b, { rw: Math.max(1, b.w - 2) * f, rh: Math.max(1, b.h - 2) * f });
    const scale = (b) => ({ x: b.x * f, y: b.y * f, w: b.w * f, h: b.h * f });
    const unit = (memory.scale ?? 1) * (det.scale ?? 1);
    // The tag hangs a few pixels under the feet and, on a dark map, only its
    // letters stand out, so it is often a separate little thing: look below too.
    const withTagSpace = (b) => {
      const under = Math.max(24 * unit, b.h * f * 0.35), side = 6 * unit;
      return { x: b.x * f - side, y: b.y * f, w: b.w * f + 2 * side, h: b.h * f + under };
    };
    const tagged = det.ignorePlayers === false ? [] : blobs.filter((b) => hasNameTag(img, withTagSpace(b), unit));
    const things = blobs.filter((b) => !tagged.includes(b)); // monsters and everything else without a name tag

    const learned = memory.sizes.length >= LEARN
      ? { w: quantile(memory.sizes.map((s) => s[0]), 0.9), h: quantile(memory.sizes.map((s) => s[1]), 0.9) }
      : null;
    const auto = world?.mobs?.length ? gameScale(memory.votes) : null;
    if (auto) memory.scale = auto;
    const k = auto ? auto * (det.scale ?? 1) : (det.scale ?? 1) * (world?.frameScale ?? 1);
    const known = world?.ref ? { w: world.ref.w * k, h: world.ref.h * k } : null;
    const ref = learned ? { w: Math.max(known?.w ?? 0, learned.w), h: Math.max(known?.h ?? 0, learned.h) } : null;
    const grow = 1 + det.percent / 100;
    const big = bySize && ref ? things.filter((b) => b.rw >= ref.w * grow && b.rh >= ref.h * grow) : [];
    // By size, a boss this map is known to have: its size is known, so what
    // was seen on screen must not hide it. Regular monsters walk side by side
    // all the time, and those pairs raise the "seen" width above a boss that
    // is less than twice as wide; the rule above then never counts the boss on
    // its own. So a thing that fits a boss in width and in height counts too.
    // A pair is as wide, but not as tall. A monster hopping over another, or
    // numbers floating above a pair, are that tall only for a moment: the
    // thing has to stay that big for FIT_FRAMES checks in a row. And the
    // enlargement must be known from the screen: with a wrong one, every
    // regular monster would fit.
    // This never counts anything smaller than the map's own bar (its largest
    // regular monster and the set percent): a boss too close to that in size
    // is left to the rule above.
    const told = bySize && auto && ref && world.ref && world.mobs.length ? all : [];
    const sized = told.filter((m) => m.w * FIT >= world.ref.w * grow && m.h * FIT >= world.ref.h * grow);
    const fitting = things.filter((b) => sized.some((m) => b.rw >= m.w * k * FIT && b.rh >= m.h * k * FIT));
    const last = memory.fit;
    const same = last && fitting.find((b) => overlap(b, last));
    const fit = same ?? fitting[0];
    memory.fit = fit ? { x: fit.x, y: fit.y, w: fit.w, h: fit.h, run: same ? last.run + 1 : 1 } : null;
    if (fit && memory.fit.run >= FIT_FRAMES && !big.includes(fit)) big.push(fit);
    // Much of the picture changed, or several "giants" appeared in the same
    // instant: the camera moved or the map changed. Start over quickly.
    if (moving > n * 0.4 || big.length >= 3) {
      memory.fit = null;
      for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * 0.5;
      return answer([], [t("המסך זז, לומד את הרקע מחדש")]);
    }
    // The background follows slow changes; things in front of it barely affect it.
    for (let i = 0; i < n; i++) bg[i] += (g.data[i] - bg[i]) * (mask[i] ? 0.003 : 0.05);

    for (const b of things) {
      memory.sizes.push([b.rw, b.rh]);
      for (const m of world?.mobs ?? []) {
        const sw = b.rw / m.w, sh = b.rh / m.h;
        if (Math.min(sw, sh) / Math.max(sw, sh) >= 0.8 && sw + sh >= 1 && sw + sh <= 10) memory.votes.push((sw + sh) / 2);
      }
    }
    if (memory.sizes.length > 400) memory.sizes.splice(0, memory.sizes.length - 400);
    if (memory.votes.length > 600) memory.votes.splice(0, memory.votes.length - 600);

    // Which regular monsters stand in the things, by picture. A thing of a
    // monster's size with no monster in it, again and again, says that the
    // pictures do not fit this screen (the game is drawn at another size, say).
    const rest = things.filter((b) => !sureBoxes.some((box) => overlap(scale(b), box))); // the boss itself is not asked about
    cost.ask = clock.now();
    const asked = askThings(frame, at, rest, f, world, memory, now, made);
    cost.ask = clock.now() - cost.ask;
    memory.pic.known += asked.fresh;
    memory.pic.tried += asked.missed;
    const explained = (b) => { const box = { x: at.x + b.x * f, y: at.y + b.y * f, w: b.w * f, h: b.h * f }; return memory.mobs.some((m) => overlap(m, box)); };

    const px = (r) => `${Math.round(r.w)}×${Math.round(r.h)}`;
    const more = [];
    if (bySize) {
      const source = !ref ? "" : known && (!learned || (known.w >= learned.w && known.h >= learned.h)) ? t`לפי המפלצות של המפה (${world.refName})`
        : known ? t("לפי המפה ולפי מה שנראה על המסך") : t("לפי מה שנראה על המסך");
      const bossNote = told.filter((m) => !watched.includes(m)).map((m) => (sized.includes(m)
        ? t`. הבוס ${m.name ?? ""} נספר מגודל ${px({ w: m.w * k * FIT, h: m.h * k * FIT })}`
        : t`. הבוס ${m.name ?? ""} קרוב בגודלו למפלצות הרגילות, ולכן נספר רק כשהוא גדול מהרגיל באחוז שנקבע`)).join("")
        || (ref && blind.length && world.mobs?.length && !auto ? t(". הבוס של המפה ייספר לפי גודלו כשיתברר בכמה המשחק מוגדל על המסך") : "");
      more.push(ref ? (auto ? t`המשחק מוגדל פי ${auto.toFixed(1)} על המסך. ` : "") + t`לפי גודל: גודל רגיל ${px(ref)} פיקסלים, ${source}. נספר מ-${px({ w: ref.w * grow, h: ref.h * grow })}${bossNote}`
        : t`לומד מה הגודל הרגיל (${memory.sizes.length}/${LEARN}). עד אז לא נספר דבר לפי גודל`);
    }
    return answer(big.map(scale), more, {
      marks: rest.filter((b) => !big.includes(b) && !explained(b)).map(scale),
      players: tagged.length,
      playerBoxes: tagged.map(scale),
      ref,
      gameScale: auto,
    });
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
