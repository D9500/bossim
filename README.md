# קורא מסך (Screen Vision)

תשתית שקוראת מסך משותף בתוך הדפדפן. שום תמונה לא נשלחת לשרת: הכול רץ בדף.

## הפעלה

האתר החי: https://d9500.github.io/screen-vision/ (לפתוח ב-Chrome במחשב).

להרצה מקומית:

    node server.mjs

ואז לפתוח את http://localhost:5178 (שיתוף מסך לא עובד מקובץ מקומי).

## איך זה בנוי

| קובץ | תפקיד |
|---|---|
| `src/engine.js` | לכידת המסך, ובכל בדיקה הרצת הגלאים על האזורים שלהם |
| `src/detectors.js` | סוגי הגלאים וכללי הספירה. כאן מוסיפים סוג חדש |
| `src/vision.js` | פונקציות תמונה טהורות: התאמת תבנית, אחוז צבע, שינוי |
| `src/app.js` | הדף: סימון אזורים, כרטיסי גלאים, יומן וייצוא |
| `src/demo.js` | מסך משחק מדומה לבדיקות |
| `src/mapcard.js`, `src/guide.js`, `src/view.js` | כרטיס המפה, ארבעת השלבים, ההתראה והיומן |
| `src/i18n.js`, `src/lang/en.js` | האנגלית של כל טקסט בדף |
| `pages/app.html`, `pages/content.mjs` | מקור הדף והמילים שלו. את `index.html` לא עורכים ביד |
| `tools/build-pages.mjs` | בונה מהם את הדפים, בעברית ובאנגלית: `npm run build` |

גלאי חדש הוא רשומה אחת ב-`TYPES` שבקובץ `detectors.js`, עם `run` שמחזיר מספר ו-`key` שקובע מה נספר.

## בדיקות

    npm test

(הדף וכלי נתוני המשחק.)

## Map awareness (size outliers by percent)

- Every 4 seconds the page reads the map name from the top-left of the shared
  screen (the minimap title) with Tesseract.js, loaded from jsDelivr on first use.
  The picture never leaves the computer.
- The name is matched against the map list of the newest MapleStory Classic
  World dump in [maplestory-wz-dumps](https://github.com/jaydieudigne-cmyk/maplestory-wz-dumps)
  (JSON made from the game's own files, updated after each patch; unofficial,
  game data is NEXON's). The monsters of that map and the size of each one's
  sprite are then loaded and kept in the browser.
- The size-outlier detector counts a moving thing that is bigger than the
  largest regular (non-boss) monster of the map by N% or more, in both width
  and height. N is 20 by default; it is a slider on the detector card.
- If what is usually seen on screen is bigger than the map data (the player's
  own character, for example), the bigger of the two is the bar.
- **A boss the map is known to have is counted by its own size as well**
  (release 10.1). Regular monsters walk side by side all the time; those pairs
  raise the "seen" width, and on a crowded map the rule above then stops
  counting a boss that is less than twice as wide as they are (found on The
  Grave of Mushmom: Zombie Mushmom 119×99 among Zombie Mushrooms 63×58). So a
  thing that reaches 85% of a boss's size on screen, in width and in height,
  for 8 checks in a row (1.6 seconds) is counted too. This needs the game's
  enlargement on screen to be known first (worked out from the regular
  monsters). The detector's status line says from which size the boss counts.
- Each boss has a tick box on the map card ("לספור כחריג גודל", "Count as a
  size outlier"), ticked by default. Unticked, that boss is one more regular
  monster of its map: it raises the bar and no longer alerts. The card says
  so, the two lines of the line-up move up to its size, and the alert banner
  no longer shows its picture. The choice is kept in the browser.
- The map can also be typed by hand; automatic reading then stays off until
  it is switched back on.

Not yet checked against the real game: reading the real minimap font, and how
often skill effects or the player's character cross the bar.
MeowDB (NiaDB) is not used: its reuse policy asks for permission before any
automated use of its data.

## Telling friends (Discord)

When something is counted, the page can post a message to a Discord channel.
Create a webhook in the channel settings (Integrations), paste its address into
the page, and press "send a test message". The address is kept only in that
browser; it is never in this repository. Only Discord webhook addresses are
accepted. Messages are at least 30 seconds apart by default, and ping nobody
unless "@here" is ticked.

To connect a bot or anything else, listen on the page for the
`screen-vision:count` event (`detail`: name, map, count, time), or add a
channel in `src/notify.js`.

## Screenshots around an alert

When something is counted, a picture of the shared screen is saved at once and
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

## Players, and the release number

- Anything with a name tag under it (white letters on a dark strip) is a
  player: it is never a giant and never "regular". A ping sounds when the
  number of players on screen goes up, a puff when it goes down.
- The header shows the release number. It is also in the address of every
  file (`?v=N`), so a refresh always loads the new code. The number is
  `release` in `pages/content.mjs`: raise it with every change (a fix between
  releases gets a point number, such as 11.1) and build the pages.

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

`next/` holds two small pages that send the old preview address on to the live
page. To preview a bigger change beside the live page again, put a copy of the
site there instead (`pages/`, `src/`, `tools/`, `test/`, `styles.css` and the
pictures), set `preview` to a number in the copy's `pages/content.mjs`, and
build it with `node next/tools/build-pages.mjs`. The copy is then served at
https://d9500.github.io/screen-vision/next/, says `noindex`, reads the game
data from the folder above, and shares the live page's saved settings. Its test
file reads `data/atlas.json` one folder further up.
