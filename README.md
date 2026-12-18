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

גלאי חדש הוא רשומה אחת ב-`TYPES` שבקובץ `detectors.js`, עם `run` שמחזיר מספר ו-`key` שקובע מה נספר.

## בדיקות

    node test/logic.test.mjs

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
  file (`?v=N` in index.html), so a refresh always loads the new code: raise
  the number in index.html with every change.
