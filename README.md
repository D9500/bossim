# Bossim

Formerly "Screen Vision" (קורא מסך).
This is the beta. The development versions before it are in [ARCHIVE.md](ARCHIVE.md).

תשתית שקוראת מסך משותף בתוך הדפדפן. שום תמונה לא נשלחת לשרת: הכול רץ בדף.

## הפעלה

האתר החי: https://d9500.github.io/bossim/ (לפתוח ב-Chrome במחשב).

להרצה מקומית:

    node server.mjs

ואז לפתוח את http://localhost:5178 (שיתוף מסך לא עובד מקובץ מקומי).

## איך זה בנוי

| קובץ | תפקיד |
|---|---|
| `src/engine.js` | לכידת המסך, ובכל בדיקה הרצת הגלאים על האזורים שלהם |
| `src/detectors.js` | סוגי הגלאים וכללי הספירה. כאן מוסיפים סוג חדש |
| `src/boss.js` | מציאת הבוס לפי התמונות שלו. רק זה מפעיל התראה |
| `src/things.js` | מי עוד על המסך: רקע שלא זז, שחקן, מפלצת רגילה, או משהו אחר שזז |
| `src/size.js` | באיזה גודל המשחק מוצג על המסך |
| `src/vision.js` | פונקציות תמונה טהורות: התאמת תבנית, אחוז צבע, שינוי, חיפוש תמונה של מפלצת |
| `src/damage.js`, `src/fight.js` | קריאת מספרי הנזק, פס החיים וה-MP; חשבון הקרב ויומן הבוסים |
| `src/fightui.js`, `src/overlay.js` | כרטיס יומן הבוסים והחלון הצף מעל המשחק |
| `src/looks.js` | תמונות המפלצות לזיהוי: אילו תמונות לטעון מ-maplestory.io, והכנתן לחיפוש |
| `src/app.js` | הדף: סימון אזורים, כרטיסי גלאים, יומן וייצוא |
| `src/demo.js` | מסך משחק מדומה לבדיקות: מפת בוס, עם תמונות המפלצות מ-maplestory.io, או עם דמויות מצוירות משלו כשהתמונות כבויות או לא זמינות |
| `src/mapcard.js`, `src/guide.js`, `src/view.js` | כרטיס המפה, ארבעת השלבים, ההתראה והיומן |
| `src/i18n.js`, `src/lang/en.js` | האנגלית של כל טקסט בדף |
| `pages/app.html`, `pages/content.mjs` | מקור הדף והמילים שלו. את `index.html` לא עורכים ביד |
| `tools/build-pages.mjs` | בונה מהם את הדפים, בעברית ובאנגלית: `npm run build` |

גלאי חדש הוא רשומה אחת ב-`TYPES` שבקובץ `detectors.js`, עם `run` שמחזיר מספר ו-`key` שקובע מה נספר.

## בדיקות

    npm test

(הדף וכלי נתוני המשחק.)

## Map awareness and the boss watch

- Every 4 seconds the page reads the map name from the top-left of the shared
  screen (the minimap title) with Tesseract.js, loaded from jsDelivr on first use.
  The picture never leaves the computer.
- The name is matched against the map list of the newest MapleStory Classic
  World dump in [maplestory-wz-dumps](https://github.com/jaydieudigne-cmyk/maplestory-wz-dumps)
  (JSON made from the game's own files, updated after each patch; unofficial,
  game data is NEXON's). The monsters of that map and the size of each one's
  sprite are then loaded and kept in the browser.
- **The alert goes off for one thing only: a boss of the current map whose own
  picture is found on the shared screen** (release 11.1). The boss's animation
  frames (standing, walking, jumping, being hit, attacking; each also mirrored)
  are loaded from maplestory.io when the map is known, and looked for in the
  whole shared picture on every check: `findSprite` in `src/vision.js`,
  `seekBosses` in `src/boss.js`, the loading in `src/looks.js`. A boss
  counts from its second sighting in a row, and once per appearance. A frame
  that does not arrive is asked for once more; pictures that are still
  incomplete stay in use and are asked for again later (release 11.2).
- How a picture is looked for (release 11.3): first by which of two points is
  the brighter one, for a few dozen pairs of points, which stays the same on a
  darker, brighter or tinted screen; then point by point, after working out how
  the screen's colours differ from the picture's. Up to half of the boss may be
  outside the side of the screen, and its lower part behind the bar at the
  bottom. With changed colours a higher score is asked for.
- A boss under a crowd (release 11.4): players who stand on it leave little of
  it to see, and never the same part for long. Where things move, anywhere in
  the shared picture, all of the boss's pictures are looked for at once, and a
  much weaker match is noted as a glimpse. Three good glimpses (or more poor
  ones) that agree on one place within 15 seconds are the boss (`crowd` in
  `src/boss.js`). A glimpse has to be clearly better than what the map's
  regular monsters get for the boss's pictures (`kinScore`), it has to hold
  with the regular monsters there covered up (`withoutKin`), and what is
  glimpsed twice in exactly the same way is scenery and is left alone. This
  waits until the size of the game is settled, about 3 seconds.
- How big the game is drawn (`src/size.js`) is measured on the monsters
  themselves, from about 0.4 to 3 times the original size, until two
  measurements agree; the pictures are then prepared again at that size.
  Until it is settled, what looks like a boss is first measured against its own picture: on a screen where everything is
  twice as big, a Zombie Mushroom looks like its boss. A close fit (a colour
  distance of 18 or less) is the boss; of about 1,250 drawings of the regular
  monsters that live with the game's bosses, in all sizes, none came nearer
  than 25. With a poorer fit it is compared with the regular monsters as well.
- Regular monsters are recognised by their pictures in the same way, inside
  the marked area, and get a green frame. They never alert. Finding them is
  also how the page knows that the pictures fit this screen: when monster-sized
  things keep showing up and none of them is a monster by its picture, the
  page says that the game is probably drawn at another size.
- Everything that moves is one of four (`src/things.js`): what does not move is
  learned as the background and is nothing; a thing with a name under its feet
  is a player; a thing with a regular monster's picture in it is that monster;
  the rest (numbers, effects, pets) is unknown and gets a thin frame. None of
  these raises an alert or holds one back: the boss is looked for on its own.
- A screen that goes black, as it does on the way to another map or channel,
  ends the boss's visit at once, also when the channel was not read. A screen
  that stays dark for four seconds is taken for a dark map.
- Why not size: until release 11 the alert went off for anything bigger than
  the regular monsters by N%. On a crowded map (found on The Grave of Mushmom)
  a few Zombie Mushrooms close together, with damage numbers over them, are as
  big as Zombie Mushmom, and the alert kept going off. The rule was left as an
  option, off by default, and was removed in release 12.2: a boss that has no
  picture does not alert, and the page says so.
- Each boss has a tick box on the map card ("להתריע כשהוא מופיע", "Alert when
  it appears"), ticked by default. Unticked, that boss no longer alerts. The
  choice is kept in the browser.
- Without pictures nothing is verified: when pictures are switched off in the
  display settings, or maplestory.io does not answer, the page says so and
  does not alert.
- The demo screen is the exception: with pictures switched off, or when
  maplestory.io does not answer, it draws figures of its own and hands them to
  the watch as the pictures to look for (`looks` in `src/demo.js`), so the
  demo works either way. The site's own screenshots are made that way, with
  none of the game's art in them.
- A check has a time budget: 8 ms to look for bosses over the whole picture
  (the pictures take turns over a few checks), 8 ms to follow the regular
  monsters it already knows, 6 ms to ask about new moving things. The result
  of a check says what each part took (`cost`). On the 960×540 demo screen a
  check of the watch takes about 22 ms (median) at 5 checks a second.
- The map can also be typed by hand; automatic reading then stays off until
  it is switched back on.

On the real game (The Grave of Mushmom, 2026-12-19, a 1372×842 window) the
regular monsters were recognised by their pictures, and they are as big on
screen as in them. Not yet seen there: the boss itself. That was checked with the game's
real pictures drawn into a page: on the demo screen, and through Chrome's own screen sharing
of a second tab at one pixel to one (frames arrive as I420 video, 1536×864).
There (release 11.3) four visits of the boss gave four alerts, about 0.7 s
after it came in, and none without a boss; its picture was found at 81% to
98%, and a check took about 38 ms. With everything enlarged 1.6 times, three
visits gave three alerts (about 50 ms). In a drawn scene of the cave the boss
was also found on every visit when half of it was outside the screen, when its
lower 40% was behind the bar, on a darker, brighter or tinted screen, and with
the game drawn from 0.5 to 2.4 times its size. With four players on the boss (release
11.4), drawn into a picture of the real cave, all 12 visits of 20 seconds gave
an alert, 2 to 3.5 seconds after the boss came in on average, and 1,400 checks of
the same crowd without it gave none. What still fails: a boss that is there for
about a second in the middle of a fight is caught half of the time.
Release 12.2 put the detector together again out of the parts that had proved
themselves, in three short files, and was compared with 12.1 on the same drawn
situations. Found on pictures of the real game: with the boss already there
when the share began, 12.1 took several seconds to tell it from its small kin
and 12.2 about one.
MeowDB (NiaDB) is not used: its reuse policy asks for permission before any
automated use of its data.

## The fight: timer, HP, damage (release 12)

- `src/fight.js` is the arithmetic: the `Fight` (how long the boss has been
  there, its HP, the player's share), the `BossLog` (one row per boss, and one
  per watch of a minute or more that ended without one; kept in local storage,
  exported as CSV) and the `Watch` (the run time, per map and channel). A boss
  unseen for 45 seconds is gone; when it comes back without a new alert (see
  below), the same fight goes on.
- Full HP is the game's own `maxHP`, kept for bosses in `data/atlas.json`.
- `src/damage.js` reads the picture around the boss while it is there: the
  damage numbers, matched with the game's digits (loaded from maplestory.io at
  run time), and the small HP bar over its head. The bar wins: with it, the HP
  left is what the bar says; without it, the numbers give "at most this much".
- The player's own share: the MP figures at the bottom change and the MP bar
  does not grow when a skill is used; the numbers that come up right then are
  theirs. Basic attacks use no MP and are not seen. Who among the *others* did
  what is not told: nothing next to a damage number says whose it is.
- The channel is not on the game's screen. `src/channel.js` reads it from the
  game's "change channel" window when that is open: the grid is found by the
  colours of its cells (pale, grey for the current channel, blue for the chosen
  one), and the number comes from the cell's place, corrected by the labels
  (compared with the game's own, loaded from maplestory.io at run time). When
  another channel was chosen and the screen goes black, the number follows.
  Until it is known, a red dot blinks next to it. It was tested on windows put
  together from the game's pictures, not yet on a live game. Typing it by hand
  always works.
- `src/overlay.js` draws the panel, on the page and in a Document
  Picture-in-Picture window that stays on top of a windowed game. The browser
  opens it only on a click. No picture of the boss goes in it: the shared
  picture would show it.
- Checked in simulation on a real picture of the cave (one attacker: about all
  of the damage read; three: about half; four with four lines each: a third)
  and through Chrome's real sharing with the demo scene (HP within 7%, own
  share 57% against 54%). Not yet checked in a real fight: that is what the
  opt-in recording is for.

## Telling friends (Discord)

When an alert goes off, the page can post a message to a Discord channel.
Create a webhook in the channel settings (Integrations), paste its address into
the page, and press "send a test message". The address is kept only in that
browser; it is never in this repository. Only Discord webhook addresses are
accepted. Messages are at least 30 seconds apart by default, and ping nobody
unless "@here" is ticked.

To connect a bot or anything else, listen on the page for the
`bossim:count` event (`detail`: name, boss, map, count, time), or add a
channel in `src/notify.js`.

## Screenshots around an alert

When an alert goes off, a picture of the shared screen is saved at once and
then every N seconds for T seconds (5 and 20 by default; "Settings" next to
"Screenshots"). Pictures go to a folder picked once in Chrome or Edge on a
computer (File System Access), or to the browser's Downloads folder otherwise.

## Song from YouTube, screenshots in the log

- The alert song can be a YouTube link (played by YouTube's embedded player;
  nothing is downloaded) or a file. A video whose owner forbids embedding
  cannot be used.
- Screenshots go to the event log (temporary), to a picked folder, or to
  Downloads. The log always shows a thumbnail.
- The map name is read from the pale blue label box above the minimap only;
  reading the whole corner at once failed on the real game.

## One visit, one alert

- A boss nobody kills walks about for minutes, off the screen and back. That is
  one visit, and one alert (`Visits` in `src/fight.js`): when it comes back, the
  event log says so, with no song, pictures or Discord message. It is new again
  after five minutes out of sight (a setting of the boss watch; 0 makes every
  return an alert), after the screen went black, when its HP bar was next to
  empty the last time it was seen, on another map or channel, or in another
  share.

## The mood

- While no screen is shared, the empty picture is a small scene
  (`src/scene.js`): a night sky, floating islands, and three bosses that get
  knocked back, by themselves or by a click. Kettlor, Sockula and Baron Toast,
  the clouds, the town emblems and the landscape behind the map's name are all
  drawn for this site. The game's art belongs to NEXON, so none of it is copied
  here or redrawn.
- Nothing in it runs while a screen is shared, so it takes nothing from the
  boss watch. A button in its corner stops the motion, it stands still for
  whoever asked the computer for less motion, and the display settings switch
  the whole mood off.

## Players, and the release number

- Anything with a name tag under it (white letters on a dark strip) is a
  player: it is never a giant and never "regular". A ping sounds when somebody
  comes, a puff when somebody leaves.
- The chat window is full of white letters too, and monsters walk behind it.
  `src/players.js` tells the two apart: a name is short and does not go on to
  the sides, somebody stands on it, and it was not there while nobody was.
  Regular monsters that are followed by their pictures are never players.
- The players log (`src/playersui.js`) says who came, when, and when they left.
  The name is read by Tesseract (`src/ocr.js`, one reader for the map and the
  names); it counts once two readings agree. Names stay in
  the page's memory only.
- The header shows the release number. It is also in the address of every
  file (`?v=N`), so a refresh always loads the new code. The number is
  `release` in `pages/content.mjs`: raise it with every change (a fix between
  releases gets a point number, such as 11.1) and build the pages.

## Passing the page on (release 12.8)

- The link button in the header copies the page's address (its canonical one,
  in the page's language) so it can be pasted to friends.
- A browser that cannot share a screen, as on a phone, says so at once in the
  empty picture, in place of offering "Share screen" there: the tool needs
  Chrome or Edge on a computer. The button beside the demo opens the phone's
  own share sheet with the link, so it can be sent on to a computer.

## The watch layout (release 13)

Release 13 is a preview for now. It is served from `next/`, at
https://d9500.github.io/bossim/next/, beside the live page, which stays
release 12.10 until the preview takes its place. This section describes the
preview, and the files it names are the copy's (`next/src/app.js`,
`next/styles.css`).

The page was rearranged around one question: what has to be in sight together
while the game is mirrored. How the screen is read did not change.

- Four parts, in the order they are read: the picture (`.stage`); what the
  watch is about and how it stands (`.side`: the map card and the watch's own
  card); what happened and who is around (`.feeds`: the event log and the
  players log); and what is set once (`.setup`: the detectors, what an alert
  does, the boss log).
- While a watch is on, the picture is fitted into the window's height, so the
  picture, the map and its boss, the live panel (timer, HP, damage,
  appearances) and the two logs are in sight without scrolling. The map card
  keeps to the map's name and its boss; its details fold under one line.
- The logs take one of two places, by the window's shape: a strip under the
  picture; or, in a window much wider than the picture (most maximised browser
  windows), the event log in a column of its own and the players log under
  the picture. The numbers were chosen so that the second never makes the
  picture smaller than the first would.
- The alert banner lies over the header instead of pushing the page down, so
  nothing moves when an alert goes off. It covers the name and the status
  line and stops before the header's buttons, so "Stop" stays in reach; a
  narrow banner drops the boss's picture to keep to the header's height. When
  the header takes two rows, and on a small screen, the banner keeps under it.
  The page measures both for the stylesheet: `data-top` on `<html>` (row,
  rows) and `--cover-end`, the room the buttons take.
- What the page has to say (what to do now, what just happened) is said in
  the row under the picture, where the key to the frames and the numbers of
  the reading stand; they give way meanwhile. Nothing is put over the picture,
  and nothing that is said moves it or changes its size. A word of
  confirmation leaves after 12 seconds, and a warning said during a watch
  after 15, so the key comes back.
- Before a watch, and after Stop, the picture has the room and the logs follow
  it at their own height; the top of the settings shows at the bottom of the
  screen, to say they are there. While no area is marked the logs step aside.
- The header offers what can be done now: "Demo screen" before a screen is
  shared, "Stop" while one is. The status line is cut short before the buttons
  drop to a second row.
- Motion: the parts glide from one arrangement to the next (View Transitions;
  none while an area is being dragged, in a background tab, or when the system
  asks for less motion), the banner slides in and out, log rows and dialogs
  fade in, buttons press in. Only `transform` and `opacity` move, on the two
  curves `--ease-out` and `--ease-in-out`.
- In a glide each part is named (the list ends `styles.css`). The picture is
  shown live all the way, never as a still of what it was, and its frame
  travels with it. Parts that move pass over parts that arrive, and the two
  logs arrive a beat after the rest. At Stop the logs do not cross the page:
  under the picture they carry other names than beside it, so they leave in
  one place and arrive in the other. The banner is a part of its own, above
  the header, so a glide never draws the header over it.
- The reading of the screen rests while the parts glide (`Engine.rest`, called
  from `morph()` in `src/app.js`): a check holds the main thread for a tenth
  of a second and more, and a glide that shares it loses most of its frames.
  A rest ends with the glide, lasts 0.8 seconds at most, and is not given
  again within 2 seconds of the last one. No glide begins when an alert goes
  off, so no alert waits for one.
- `body` carries three attributes that the stylesheet reads: `data-view`
  (idle, setup, watch), `data-feeds` (off, under, on) and `data-compact` (on
  while the map card is folded). They are set in one place, `layout()` in
  `src/app.js`.

## Game data atlas and the update routine

- `data/atlas.json` is this site's own snapshot of what it needs from the game
  data: every map with its town mark and its monsters, and every monster with
  its level, its size, whether it is a boss, and the number of its picture.
  `tools/update-data.mjs` builds it from the newest dump (`npm run update-data`).
- The workflow "Update game data" (`.github/workflows/update-data.yml`) is
  scheduled to look for a newer dump every hour (GitHub runs a schedule when it
  has room, and skips some hours). When the game was updated it rebuilds the
  atlas and the pages that quote it, runs the tests, commits and publishes the
  site. The atlas
  also records what the update changed (new maps, changed monsters). Nothing
  is committed when there is nothing new. It can be run by hand, or switched
  off, in the repository's Actions tab.
- A page that finds a dump newer than the atlas reads the dump itself, so a
  new map works even before the routine has run.

## Release 11: the redesign

Release 11 redesigned the page. How the screen is read did not change. It was
previewed in a folder named `next/`, beside the live page, and took the live
page's place on 19.12.2026.

New in it: a colour system with dark and light themes, a status line with a
mascot, a four-step guide, an alert banner, a typed event log, a map card with
the town's emblem, the map's boss and a to-scale line-up of its monsters, a
list of the game's boss maps, and what the game's last update changed.

Monster pictures are shown straight from [maplestory.io](https://maplestory.io/)
(GMS v83 pictures, matched by monster name); none is stored in this
repository, and they can be switched off on the page. The font (Rubik) comes
from Google Fonts. Game data and pictures are NEXON's; this is an unofficial
fan tool.

### Two languages, accessibility, and what search engines need

- **Two languages.** The page is written in Hebrew, in the scripts and in
  `pages/app.html`. `src/lang/en.js` holds the English of every text, looked up
  by the Hebrew text; `t("…")` and ``t`…` `` in the scripts do the looking up.
  A page has one language, set by its `<html lang>`: Hebrew at the site's
  address, English under `en/`. The link in the header opens the same page in
  the other language and remembers the choice. Nobody is moved by their
  browser's language alone; a reader whose browser asks for the other language
  gets a one-line hint.
- **The pages are built, not written.** `node tools/build-pages.mjs` (or
  `npm run build`) makes `index.html`, `en/index.html`, the privacy, terms and
  accessibility pages in both languages, `sitemap.xml`, the web manifests,
  `llms.txt` and `404.html` out of `pages/app.html`, `pages/content.mjs` and
  the game data. Change the sources, run the tool, commit both. The tests fail
  when a text has no English, when a built page is out of date, and when what
  search engines are told differs from what is on the page. The update routine
  runs the tool too, because the pages quote the game data (the boss table,
  the counts).
- **For search engines and answer engines:** a title and a description for each
  page, canonical addresses, `hreflang` pairs, link-preview pictures, JSON-LD
  (WebSite, WebApplication, FAQPage, BreadcrumbList), and a block of plain
  words under the tool, in the HTML itself: what it is, how it works, the boss
  table, questions and answers.
- **Accessibility** (the aim is WCAG 2.1 AA, which the Israeli standard 5568
  follows): a skip link, a solid focus line, marking an area with the keyboard
  or with two clicks instead of a drag, a name for every control, and contrast
  fixes in both themes.
- **Nothing jumps while the page loads.** The built page comes with what its
  script would draw first: the four steps of the guide, the map card before a
  map is known, and the icons of its buttons. A test keeps the two the same.
  The two controls that wait for the game data keep their room meanwhile.
- The pictures (icons, link previews, the screenshot of the tool at work) are
  screenshots of `pages/art.html` and of the demo screen.
- A project page cannot have a `robots.txt` of its own: search engines read
  only the one at the root of `d9500.github.io`. Nothing is blocked. The
  sitemap is handed in by hand, in Google Search Console and Bing Webmaster
  Tools.

### Previewing a bigger change

To preview a bigger change beside the live page, put a copy of the site in a
folder named `next/` (`pages/`, `src/`, `tools/`, `test/`, `styles.css` and the
pictures), set `preview` to a number in the copy's `pages/content.mjs`, and
build it with `node next/tools/build-pages.mjs`. The copy is then served at
https://d9500.github.io/bossim/next/, says `noindex`, reads the game
data from the folder above, and shares the live page's saved settings. Its tests
read `data/atlas.json` one folder further up.
