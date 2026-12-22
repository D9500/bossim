// The words of the site that are not part of the tool itself: titles and
// descriptions for search engines, the "about" block with its questions and
// answers, and the privacy, terms and accessibility pages, in every language.
// tools/build-pages.mjs turns this and pages/app.html into the pages people open.
//
// {maps}, {mobs}, {every}, {duration}, {dataDate} and
// {updated} are filled from the game data and the tool's own settings, so the
// words never drift from what the tool does.

export const SITE = {
  origin: "https://d9500.github.io",
  base: "/bossim/", // where the released site is served
  name: "Bossim",
  names: { he: "Bossim", en: "Bossim" }, // what each language calls the site (Latin letters in both)
  formerly: ["Screen Vision", "קורא מסך"], // the names before the beta; search engines learn them as alternate names
  repo: "https://github.com/D9500/bossim",
  issues: "https://github.com/D9500/bossim/issues",
  author: { name: "D9500", url: "https://github.com/D9500" },
  release: "13", // text: a number would drop the 0 of 12.10
  preview: 1, // 0 for the released version; a preview is served from a folder named next/
  updated: "2026-12-22", // the day these words last changed
  languages: ["he", "en"],
  home: "he", // the language served at the site's own address; the others live in a folder of their own
  fallback: "en", // the page for readers of any other language
  shot: { width: 1280, height: 800 }, // shot-<language>.webp: the tool at work, made by a screenshot of its own demo screen
  fonts: "google", // where the typeface comes from: "google" (Google's servers) or "local" (files kept with the site)
  game: { name: "MapleStory", url: "https://en.wikipedia.org/wiki/MapleStory", owner: "NEXON" },
};

const MONTHS = {
  he: ["ינואר", "פברואר", "מרץ", "אפריל", "מאי", "יוני", "יולי", "אוגוסט", "ספטמבר", "אוקטובר", "נובמבר", "דצמבר"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};
/** "2026-12-18" as people write it: "18 בדצמבר 2026", "18 December 2026". Written out here, so every computer gives the same words. */
export function longDate(day, lang) {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${lang === "he" ? "ב" : ""}${MONTHS[lang][month - 1]} ${year}`;
}

/**
 * Small words of the parts every page shares. `otherLanguage` and `keep` are the
 * hint shown to a reader whose browser asks for the other language, so on the
 * Hebrew pages they are in English, and on the English pages in Hebrew.
 */
export const WORDS = {
  he: {
    version: (n, preview) => (preview ? `בטא · גרסה ${n} · תצוגה מקדימה ${preview}` : `בטא · גרסה ${n}`),
    skip: "דלג לתוכן",
    language: "שפה",
    home: "הכלי",
    about: "על הכלי ושאלות נפוצות",
    privacy: "פרטיות",
    terms: "תנאי שימוש",
    accessibility: "הצהרת נגישות",
    source: "קוד המקור",
    siteLinks: "קישורי האתר",
    unofficial: "כלי מעריצים לא רשמי. MapleStory והנתונים שלו שייכים ל-NEXON.",
    updated: "עודכן ב-{updated}",
    back: "חזרה לכלי",
    otherLanguage: 'This page is also available in <a href="{href}" hreflang="en" data-lang="en">English</a>.',
    keep: "Stay with Hebrew",
    imageAlt: "Bossim: ינשוף שומר על מסך משחק, ומסגרת אדומה סביב מפלצת גדולה",
  },
  en: {
    version: (n, preview) => (preview ? `Beta · release ${n} · preview ${preview}` : `Beta · release ${n}`),
    skip: "Skip to content",
    language: "Language",
    home: "The tool",
    about: "About and questions",
    privacy: "Privacy",
    terms: "Terms of use",
    accessibility: "Accessibility statement",
    source: "Source code",
    siteLinks: "Site links",
    unofficial: "An unofficial fan tool. MapleStory and its data belong to NEXON.",
    updated: "Updated on {updated}",
    back: "Back to the tool",
    otherLanguage: 'הדף זמין גם <a href="{href}" hreflang="he" data-lang="he">בעברית</a>.',
    keep: "להישאר באנגלית",
    imageAlt: "Bossim: an owl watching a game screen, with a red frame around a big monster",
  },
};

/** The tool's own page: what search engines and link previews show, and the block of words under the tool. */
export const HOME = {
  he: {
    title: "Bossim: התראת בוס ל-MapleStory",
    description: "כלי חינמי בדפדפן לשחקני MapleStory Classic World: משתפים את חלון המשחק ומקבלים שיר, הודעת Discord וצילומי מסך כשמופיע בוס. התמונה נשארת במחשב שלך.",
    requirements: "דפדפן Chrome או Edge במחשב, עם JavaScript ושיתוף מסך.",
    features: ["זיהוי אוטומטי של המפה מתוך המסך", "התראה בשיר כשהבוס של המפה מופיע", "אימות הבוס לפי התמונה שלו, בלי התראות על מפלצות רגילות", "הודעה וצילומי מסך ל-Discord", "שמירת צילומי מסך במחשב", "התעלמות משחקנים אחרים", "נתוני מפות ובוסים שמתעדכנים לבד"],
    about: {
      heading: "מה זה Bossim?",
      lead: "Bossim הוא כלי חינמי שרץ בדפדפן, לשחקני MapleStory Classic World. משתפים איתו את חלון המשחק, והוא מזהה לבד באיזו מפה נמצאים, מחפש על המסך את הבוס של המפה לפי התמונה שלו, ומתריע בשיר, בהודעת Discord ובצילומי מסך ברגע שהבוס מופיע. מפלצות רגילות מזוהות ואינן מפעילות התראה. התמונה מנותחת במחשב שלך בלבד ואינה נשלחת לשום שרת.",
      shotAlt: "Bossim בזמן התראה: בתמונת המסך המשותף מסגרת אדומה עם שם הבוס סביב הבוס ומסגרות ירוקות סביב המפלצות הרגילות, בראש הדף ההודעה \"הבוס הופיע!\", לצד התמונה כרטיס המפה עם הבוס ומצב השמירה (שעון, ה-HP של הבוס והנזק), ומתחתיה יומן האירועים ויומן השחקנים.",
      shotCaption: "Bossim על מסך ההדגמה שלו, ברגע שהבוס מופיע.",
      how: "איך זה עובד",
      steps: [
        ["משתפים את חלון המשחק.", "לוחצים על \"שתף מסך\" ב-Chrome או ב-Edge במחשב ובוחרים את חלון המשחק. אפשר לנסות קודם את מסך ההדגמה, בלי משחק."],
        ["המפה מזוהה לבד.", "שם המפה נקרא מהפינה השמאלית העליונה של המשחק, והמפלצות שלה עם הגדלים שלהן נטענות מנתוני המשחק: {maps} מפות ו-{mobs} מפלצות."],
        ["מסמנים את אזור הציד.", "מלבן סביב המקום שבו המפלצות מופיעות: בגרירה, בשתי לחיצות או במקלדת."],
        ["הדף שומר על המפה.", "התמונות של הבוס ושל המפלצות של המפה נטענות, והדף מחפש אותן על המסך. בוס שנמצא לפי התמונה שלו פעמיים ברצף מפעיל התראה. מפלצות רגילות מקבלות מסגרת ירוקה ואינן מפעילות התראה."],
      ],
      factsHeading: "בקצרה",
      facts: [
        ["מחיר", "חינם. בלי הרשמה, בלי התקנה ובלי פרסומות."],
        ["משחק", "MapleStory Classic World."],
        ["דפדפן", "Chrome או Edge במחשב. לא בטלפון."],
        ["פרטיות", "תמונת המסך מנותחת במחשב שלך ואינה נשלחת."],
        ["נתוני המשחק", "{maps} מפות ו-{mobs} מפלצות, מעודכנים ל-{dataDate}."],
        ["קוד המקור", '<a href="{repo}">פתוח לעיון ב-GitHub</a>.'],
      ],
      bossesHeading: "הבוסים של Classic World והמפות שלהם",
      bossesIntro: "הרשימה נבנית מנתוני המשחק ומתעדכנת לבד כשהמשחק מתעדכן. הגודל הוא גודל הדמות בפיקסלים, רוחב על גובה.",
      bossColumns: ["בוס", "רמה", "מפה", "גודל בפיקסלים"],
      faqHeading: "שאלות נפוצות",
      updated: "הדף עודכן ב-{updated}. נתוני המשחק מעודכנים ל-{dataDate}.",
    },
    faq: [
      ["האם תמונת המסך שלי נשלחת לאנשהו?", "לא. התמונה מנותחת בתוך הדפדפן, במחשב שלך, ואינה נשלחת לשום שרת. רק אם הגדרת בעצמך כתובת webhook של Discord, נשלחים לערוץ שבחרת נוסח ההתראה, שם המפה, השרת והערוץ במשחק וצילומי המסך של ההתראה."],
      ["האם הכלי נוגע במשחק, והאם הוא בוט?", "לא. הכלי רק מסתכל על התמונה שאתה משתף, כמו צופה בשידור. הוא לא קורא את זיכרון המשחק, לא משנה קבצים ולא שולח הקשות או לחיצות. עם זאת זה כלי מעריצים לא רשמי, והשימוש בו באחריותך ובכפוף לתנאי השימוש של המשחק."],
      ["באילו דפדפנים ומכשירים זה עובד?", "הכלי נבנה ונבדק ב-Chrome וב-Edge במחשב. דפדפנים אחרים במחשב שיודעים לשתף מסך עשויים לעבוד, אבל לא נבדקו, ושמירת צילומים לתיקייה דורשת Chrome או Edge. בטלפון זה לא עובד, כי דפדפן בטלפון לא יכול לשתף את המסך של משחק אחר."],
      ["איך הכלי יודע שהופיע בוס?", "לכל מפה יש בנתוני המשחק רשימת מפלצות, ומי מהן בוס. הכלי טוען את התמונות של הבוס (עמידה, הליכה, קפיצה, פגיעה והתקפה, לשני הכיוונים) ומחפש אותן על המסך המשותף כמה פעמים בשנייה. רק כשתמונה של הבוס נמצאת פעמיים ברצף מופעלת התראה. גודל לבדו לא מפעיל התראה: כמה מפלצות רגילות צמודות, עם מספרי נזק מעליהן, גדולות כמו בוס. גם המפלצות הרגילות מזוהות לפי התמונות שלהן ומקבלות מסגרת, בלי התראה, וכך רואים שהזיהוי עובד על המסך שלך. על בוס שאין לו תמונה במאגר אי אפשר להתריע, והדף אומר זאת. בכרטיס המפה אפשר לכבות את ההתראה על בוס מסוים. שחקנים אחרים לא נספרים: הם מזוהים לפי תג השם שמתחתם, ונרשמים ביומן שחקנים נפרד עם השם ושעת ההגעה."],
      ["מה קורה כשמופיע בוס?", "מתנגן השיר שבחרת (קישור ליוטיוב או קובץ שמע), מופיעה התראה בראש הדף, החלון הצף מעל המשחק הופך לאדום ומתחיל טיימר, נשלחת הודעה ל-Discord אם הגדרת, ונשמרים צילומי מסך: אחד מיד, ואחר כך אחד כל {every} שניות במשך {duration} שניות, לפי ברירת המחדל. הכול נרשם ביומן האירועים, והבוס נרשם ביומן הבוסים עם המפה, הערוץ וזמן ההמתנה. את מספר הערוץ ואת השרת הכלי קורא כשבוחרים ערוץ במסך הכניסה למשחק, או מחלון הערוצים של המשחק כשפותחים אותו, ואפשר גם להקליד את מספר הערוץ."],
      ["איך מחושב הנזק לבוס?", "החיים המלאים של כל בוס ידועים מקובצי המשחק (למשל 66,640 ל-Zombie Mushmom). הכלי קורא מהמסך את מספרי הנזק שקופצים מעל הבוס ואת פס החיים הקטן שמעל הראש שלו, אם המשחק מציג אותו. החלק שלך הוא הערכה: מספרים שהופיעו מיד אחרי שה-MP שלך ירד נחשבים שלך, והשאר נחשבים של אחרים. בקרב צפוף חלק מהמספרים מוסתרים, ולכן זו הערכה ולא מדידה מדויקת."],
      ["האם זה עולה כסף או דורש הרשמה?", "לא. הכלי חינמי, בלי הרשמה, בלי התקנה, בלי פרסומות ובלי מעקב. ההגדרות נשמרות בדפדפן שלך בלבד."],
      ["מאיפה נתוני המפות והמפלצות, וכמה הם מעודכנים?", "מקובצי המשחק עצמם, דרך מאגר ציבורי בשם maplestory-wz-dumps. בדיקה אוטומטית מתוזמנת לכל שעה, וכשהמשחק מתעדכן הנתונים נבנים מחדש. הנתונים שייכים ל-NEXON."],
      ["האם זה כלי רשמי של NEXON?", "לא. זה כלי מעריצים עצמאי וחינמי, שאינו קשור ל-NEXON ואינו מאושר על ידה. MapleStory והנתונים שלו שייכים ל-NEXON."],
    ],
  },
  en: {
    title: "Bossim: boss alert for MapleStory Classic World",
    description: "Free browser tool for MapleStory Classic World: share the game window, get a song, a Discord ping and screenshots when a boss appears. Nothing is uploaded.",
    requirements: "Chrome or Edge on a computer, with JavaScript and screen sharing.",
    features: ["Recognises the map from the screen", "Plays a song when the map's boss appears", "Verifies the boss by its own picture, with no alerts for regular monsters", "Posts a message and screenshots to Discord", "Saves screenshots on your computer", "Ignores other players", "Map and boss data that updates itself"],
    about: {
      heading: "What is Bossim?",
      lead: "Bossim is a free tool that runs in the browser, for players of MapleStory Classic World. You share the game window with it, and it works out which map you are on, looks for that map's boss on the screen by the boss's own picture, and alerts you with a song, a Discord message and screenshots the moment the boss appears. Regular monsters are recognised and do not set off an alert. The picture is analysed on your own computer and is never sent to a server.",
      shotAlt: "Bossim during an alert: on the picture of the shared screen a red frame with the boss's name surrounds the boss and green frames surround the regular monsters, the message \"The boss appeared!\" is at the top of the page, beside the picture are the map card with the boss and the watch status (a timer, the boss's HP and the damage done), and under it are the event log and the players log.",
      shotCaption: "Bossim on its own demo screen, the moment the boss appears.",
      how: "How it works",
      steps: [
        ["Share the game window.", "Press \"Share screen\" in Chrome or Edge on a computer and choose the game window. You can try the demo screen first, with no game."],
        ["The map is recognised for you.", "The map's name is read from the top-left corner of the game, and its monsters and their sizes are loaded from the game data: {maps} maps and {mobs} monsters."],
        ["Mark the hunting area.", "A rectangle around the place where the monsters appear: drag it, click two corners, or use the keyboard."],
        ["The page watches the map.", "The pictures of the map's boss and monsters are loaded, and the page looks for them on the screen. A boss found by its picture twice in a row sets off the alert. Regular monsters get a green frame and do not set off an alert."],
      ],
      factsHeading: "In short",
      facts: [
        ["Price", "Free. No account, no installation, no ads."],
        ["Game", "MapleStory Classic World."],
        ["Browser", "Chrome or Edge on a computer. Not on a phone."],
        ["Privacy", "The screen picture is analysed on your computer and is not sent anywhere."],
        ["Game data", "{maps} maps and {mobs} monsters, current as of {dataDate}."],
        ["Source code", '<a href="{repo}">Open to read on GitHub</a>.'],
      ],
      bossesHeading: "The bosses of Classic World and their maps",
      bossesIntro: "The list is built from the game data and updates itself when the game is updated. Size is the size of the sprite in pixels, width by height.",
      bossColumns: ["Boss", "Level", "Map", "Size in pixels"],
      faqHeading: "Questions and answers",
      updated: "This page was updated on {updated}. The game data is current as of {dataDate}.",
    },
    faq: [
      ["Is my screen picture sent anywhere?", "No. The picture is analysed inside the browser, on your computer, and is not sent to any server. Only if you yourself set a Discord webhook address are the alert text, the map's name, the game world and channel, and the alert's screenshots sent to the channel you chose."],
      ["Does the tool touch the game, and is it a bot?", "No. The tool only looks at the picture you share, like a viewer of a stream. It does not read the game's memory, change its files or send key presses or clicks. It is still an unofficial fan tool, and using it is your responsibility, under the game's terms of service."],
      ["Which browsers and devices does it work on?", "The tool is built for and tested on Chrome and Edge on a computer. Other desktop browsers that can share a screen may work but are untested, and saving screenshots to a folder needs Chrome or Edge. It does not work on a phone, because a phone's browser cannot share the screen of another game."],
      ["How does the tool know a boss has appeared?", "The game data lists every map's monsters, and which of them is a boss. The tool loads the boss's pictures (standing, walking, jumping, being hit and attacking, facing both ways) and looks for them on the shared screen several times a second. Only when a picture of the boss is found twice in a row does the alert go off. Size alone does not set off an alert: a few regular monsters close together, with damage numbers over them, are as big as a boss. The regular monsters are recognised by their pictures too and get a frame, with no alert, which shows that recognition works on your screen. A boss that has no picture cannot raise an alert, and the page says so. On the map card you can switch off the alert for a particular boss. Other players are not counted: they are recognised by the name tag under them, and are written to a separate players log with their name and when they came."],
      ["What happens when a boss appears?", "The song you chose plays (a YouTube link or an audio file), an alert shows at the top of the page, the floating window over the game turns red and starts a timer, a message goes to Discord if you set that up, and screenshots are saved: one at once, then one every {every} seconds for {duration} seconds by default. Everything is written to the event log, and the boss to the boss log, with its map, channel and waiting time. The tool reads the channel number and the world when you pick a channel on the game's login screen, or from the game's channel window when you open it, and you can also type the channel number."],
      ["How is the damage to the boss worked out?", "Every boss's full HP is known from the game's files (66,640 for Zombie Mushmom, for example). The tool reads the damage numbers that jump up above the boss off the screen, and the small HP bar over its head when the game shows one. Your own share is an estimate: numbers that come up right after your MP went down count as yours, and the rest as others'. In a crowded fight some numbers are hidden, so this is an estimate, not an exact measurement."],
      ["Does it cost money or need an account?", "No. The tool is free, with no account, no installation, no ads and no tracking. Your settings are kept in your own browser only."],
      ["Where does the map and monster data come from, and how current is it?", "From the game's own files, through a public repository called maplestory-wz-dumps. An automatic check is scheduled every hour, and when the game is updated the data is rebuilt. The data belongs to NEXON."],
      ["Is this an official NEXON tool?", "No. It is an independent, free fan tool that is not affiliated with or endorsed by NEXON. MapleStory and its data belong to NEXON."],
    ],
  },
};

/** The pages of words. `body` is HTML; {issues}, {repo} and {updated} are filled in. */
export const PAGES = {
  privacy: {
    he: {
      title: "מדיניות פרטיות · Bossim",
      heading: "מדיניות פרטיות",
      description: "Bossim לא אוסף מידע אישי: אין הרשמה, אין מעקב, ותמונת המסך מנותחת במחשב שלך בלבד. כאן מפורט מה נשמר בדפדפן ולאילו שירותים הדף פונה.",
      body: `
<h2>בקצרה</h2>
<p>Bossim לא אוסף עליך מידע. אין הרשמה, אין מעקב, אין פרסומות, ואין שרת שמקבל את תמונת המסך שלך. הכול קורה בדפדפן שלך.</p>

<h2>מה קורה לתמונת המסך</h2>
<p>התמונה שאתה משתף מנותחת בתוך הדפדפן, במחשב שלך. היא אינה נשמרת ואינה נשלחת, חוץ משלושה דברים שאתה מפעיל בעצמך:</p>
<ul>
  <li><b>צילומי מסך של התראה.</b> הם נשמרים ביומן האירועים הזמני של הדף, בתיקייה שבחרת במחשב או בתיקיית ההורדות.</li>
  <li><b>הקלטת הקרב.</b> רק אם סימנת זאת, הקרב מוקלט לווידאו בזיכרון הדף. הקובץ נשמר רק אם לחצת על הקישור לשמירה, ואינו נשלח לשום מקום.</li>
  <li><b>הודעת Discord.</b> אם הגדרת כתובת webhook, נשלחים לערוץ שלך נוסח ההתראה, שם המפה, השרת והערוץ במשחק, השעה, ואם ביקשת גם צילומי המסך.</li>
</ul>

<h2>מה נשמר בדפדפן שלך</h2>
<p>ההגדרות נשמרות באחסון המקומי של הדפדפן, במחשב שלך בלבד: הגלאים שהגדרת, הגדרות התצוגה והשפה, הגדרות הצילום, השיר שבחרת, כתובת ה-webhook, הרשאת הגישה לתיקיית הצילומים, מספר הערוץ ושם השרת במשחק, ויומן הבוסים. האתר אינו שומר קובצי Cookie, והמידע הזה אינו משמש למעקב. אפשר למחוק אותו בכל רגע בהגדרות הדפדפן, במחיקת נתוני האתר.</p>
<p>שמות של שחקנים שנקראו מהמסך מופיעים ביומן השחקנים שבדף בלבד. הם אינם נשמרים באחסון של הדפדפן ואינם נשלחים, ונמחקים כשסוגרים את הדף.</p>

<h2 id="services">שירותים חיצוניים שהדפדפן שלך פונה אליהם</h2>
<p>כמו בכל אתר, שירות שהדפדפן פונה אליו רואה את כתובת ה-IP שלך. אלה השירותים, ומתי הדף פונה אליהם:</p>
<table aria-labelledby="services">
  <thead><tr><th scope="col">שירות</th><th scope="col">מתי</th><th scope="col">מה מגיע אליו</th></tr></thead>
  <tbody>
    <tr><th scope="row">GitHub Pages</th><td>תמיד. זה האחסון של האתר ושל נתוני המשחק שלו.</td><td>כתובת ה-IP ופרטי הדפדפן, כמו בכל אתר.</td></tr>
    <tr><th scope="row">GitHub</th><td>כשהדף בודק אם יש נתוני משחק חדשים יותר.</td><td>כתובת ה-IP.</td></tr>
    <tr><th scope="row">jsDelivr</th><td>כשמתחיל זיהוי שם המפה: משם יורד מנוע זיהוי הטקסט.</td><td>כתובת ה-IP. התמונה עצמה אינה נשלחת: הזיהוי רץ בדפדפן.</td></tr>
    <tr><th scope="row">maplestory.io</th><td>כשתמונות המפלצות פועלות: להצגה בדף, ולזיהוי הבוס, המפלצות ומספרי הנזק על המסך (הזיהוי עצמו נעשה במחשב שלך). אפשר לכבות בהגדרות התצוגה, ואז אין זיהוי לפי תמונה.</td><td>כתובת ה-IP, ואיזו תמונה התבקשה.</td></tr>
    {fontRow}
    <tr><th scope="row">YouTube</th><td>רק אם חיברת שיר מיוטיוב.</td><td>כתובת ה-IP. הנגן של YouTube עשוי לשמור קובצי Cookie משלו.</td></tr>
    <tr><th scope="row">Discord</th><td>רק אם הגדרת כתובת webhook.</td><td>נוסח ההתראה, שם המפה, השעה וצילומי המסך.</td></tr>
  </tbody>
</table>
<p>לאתר אין שליטה במה שהשירותים האלה רושמים, ולכל אחד מהם מדיניות פרטיות משלו.</p>

<h2>ילדים</h2>
<p>האתר אינו אוסף מידע אישי מאף אחד, בכל גיל.</p>

<h2>הזכויות שלך</h2>
<p>מכיוון שהאתר אינו שומר עליך מידע, אין אצלו מה לעיין בו, לתקן או למחוק. את מה שנשמר בדפדפן שלך אתה מוחק בעצמך.</p>

<h2>מי מפעיל את האתר, ויצירת קשר</h2>
<p>האתר הוא פרויקט מעריצים פרטי, ללא מטרת רווח, של משתמש GitHub בשם D9500. שאלות ובקשות בנושא פרטיות: <a href="{issues}">פתיחת פנייה במאגר הקוד</a>.</p>

<h2>שינויים</h2>
<p>אם המדיניות תשתנה, התאריך שבתחתית הדף יתעדכן.</p>`,
      fontRow: '<tr><th scope="row">Google Fonts</th><td>בטעינת הדף, בשביל הגופן.</td><td>כתובת ה-IP.</td></tr>',
    },
    en: {
      title: "Privacy · Bossim",
      heading: "Privacy",
      description: "Bossim collects no personal data: no account, no tracking, and your screen is analysed on your own computer. What the browser keeps, and who it contacts.",
      body: `
<h2>In short</h2>
<p>Bossim collects nothing about you. There is no account, no tracking, no advertising, and no server that receives your screen. Everything happens in your browser.</p>

<h2>What happens to the screen picture</h2>
<p>The picture you share is analysed inside the browser, on your computer. It is not stored and not sent, except for three things you turn on yourself:</p>
<ul>
  <li><b>Screenshots of an alert.</b> They are kept in the page's temporary event log, in a folder you chose on your computer, or in the Downloads folder.</li>
  <li><b>A recording of the fight.</b> Only if you ticked it, the fight is recorded as video in the page's memory. The file is saved only if you click the link to save it, and it is not sent anywhere.</li>
  <li><b>A Discord message.</b> If you set a webhook address, the alert text, the map's name, the game world and channel, the time and, if you asked for them, the screenshots are sent to your channel.</li>
</ul>

<h2>What is kept in your browser</h2>
<p>Your settings are kept in the browser's local storage, on your computer only: the detectors you set up, the display and language settings, the screenshot settings, the song you chose, the webhook address, the permission to use the screenshots folder, the channel number and the game world's name, and the boss log. The site sets no cookies, and none of this is used for tracking. You can delete it at any time in the browser's settings, by clearing the site's data.</p>
<p>Names of players read from the screen appear only in the page's players log. They are not kept in the browser's storage and not sent, and they are deleted when you close the page.</p>

<h2 id="services">Outside services your browser contacts</h2>
<p>As with any website, a service your browser contacts sees your IP address. These are the services, and when the page contacts them:</p>
<table aria-labelledby="services">
  <thead><tr><th scope="col">Service</th><th scope="col">When</th><th scope="col">What reaches it</th></tr></thead>
  <tbody>
    <tr><th scope="row">GitHub Pages</th><td>Always. It hosts the site and its game data.</td><td>Your IP address and browser details, as with any website.</td></tr>
    <tr><th scope="row">GitHub</th><td>When the page checks whether newer game data exists.</td><td>Your IP address.</td></tr>
    <tr><th scope="row">jsDelivr</th><td>When map recognition starts: the text recognition engine is downloaded from there.</td><td>Your IP address. The picture itself is not sent: recognition runs in the browser.</td></tr>
    <tr><th scope="row">maplestory.io</th><td>When monster pictures are on: to show them on the page, and to recognise the boss, the monsters and the damage numbers on the screen (the recognising itself happens on your computer). You can turn them off in the display settings; then nothing is recognised by picture.</td><td>Your IP address, and which picture was asked for.</td></tr>
    {fontRow}
    <tr><th scope="row">YouTube</th><td>Only if you connected a song from YouTube.</td><td>Your IP address. YouTube's player may set cookies of its own.</td></tr>
    <tr><th scope="row">Discord</th><td>Only if you set a webhook address.</td><td>The alert text, the map's name, the time and the screenshots.</td></tr>
  </tbody>
</table>
<p>The site has no control over what these services record, and each has its own privacy policy.</p>

<h2>Children</h2>
<p>The site collects personal data from no one, of any age.</p>

<h2>Your rights</h2>
<p>Because the site holds nothing about you, there is nothing held to see, correct or delete. What is kept in your browser you delete yourself.</p>

<h2>Who runs the site, and contact</h2>
<p>The site is a private, non-profit fan project by the GitHub user D9500. Privacy questions and requests: <a href="{issues}">open an issue in the code repository</a>.</p>

<h2>Changes</h2>
<p>If this policy changes, the date at the bottom of the page changes with it.</p>`,
      fontRow: '<tr><th scope="row">Google Fonts</th><td>When the page loads, for the typeface.</td><td>Your IP address.</td></tr>',
    },
  },

  terms: {
    he: {
      title: "תנאי שימוש · Bossim",
      heading: "תנאי שימוש",
      description: "Bossim הוא כלי מעריצים חינמי ולא רשמי ל-MapleStory Classic World. השימוש בו באחריותך, והוא ניתן כמות שהוא, בלי אחריות.",
      body: `
<h2>מה זה</h2>
<p>Bossim הוא כלי מעריצים חינמי. הוא אינו כלי רשמי, אינו קשור ל-NEXON ואינו מאושר על ידה. MapleStory, שמות המפות והמפלצות ושאר נתוני המשחק שייכים ל-NEXON.</p>

<h2>השימוש באחריותך</h2>
<p>הכלי ניתן כמות שהוא, בלי אחריות מכל סוג. הוא עלול לפספס בוס או להתריע לשווא. מפעיל האתר אינו אחראי לנזק או לאובדן שנגרמו מהשימוש בכלי או מהסתמכות עליו.</p>

<h2>המשחק והתנאים שלו</h2>
<p>הכלי רק מסתכל על תמונת המסך שאתה משתף. הוא לא קורא את זיכרון המשחק, לא משנה את קבציו ולא שולח הקשות או לחיצות. עם זאת, האחריות לוודא שהשימוש בכלי תואם את תנאי השימוש של המשחק היא שלך.</p>

<h2>תוכן של אחרים</h2>
<p>נתוני המפות והמפלצות מגיעים מקובצי המשחק, דרך המאגר הציבורי maplestory-wz-dumps. תמונות המפלצות נטענות ישירות מהאתר maplestory.io, להצגה ולזיהוי על המסך, ואינן מאוחסנות כאן. בעל זכויות שמבקש להסיר תוכן מוזמן <a href="{issues}">לפנות דרך מאגר הקוד</a>, והבקשה תטופל.</p>

<h2>השיר וההודעות שלך</h2>
<p>את השיר, את כתובת ה-webhook ואת נוסח ההודעה אתה בוחר. האחריות לזכויות בשיר ולתוכן ההודעות שנשלחות לערוץ שלך היא שלך.</p>

<h2>קוד המקור</h2>
<p>קוד המקור של הכלי <a href="{repo}">גלוי לעיון ב-GitHub</a>.</p>

<h2>שינויים וזמינות</h2>
<p>הכלי עשוי להשתנות או להפסיק לפעול בלי הודעה מראש. אם התנאים ישתנו, התאריך שבתחתית הדף יתעדכן.</p>

<h2>יצירת קשר</h2>
<p><a href="{issues}">פתיחת פנייה במאגר הקוד</a>.</p>`,
    },
    en: {
      title: "Terms of use · Bossim",
      heading: "Terms of use",
      description: "Bossim is a free, unofficial fan tool for MapleStory Classic World. You use it at your own risk; it is provided as is, with no warranty.",
      body: `
<h2>What this is</h2>
<p>Bossim is a free fan tool. It is not an official tool, and it is not affiliated with or endorsed by NEXON. MapleStory, the names of its maps and monsters and the rest of the game's data belong to NEXON.</p>

<h2>You use it at your own risk</h2>
<p>The tool is provided as is, with no warranty of any kind. It may miss a boss or raise a false alert. The site's operator is not liable for damage or loss caused by using the tool or relying on it.</p>

<h2>The game and its terms</h2>
<p>The tool only looks at the screen picture you share. It does not read the game's memory, change its files or send key presses or clicks. Making sure that using the tool fits the game's terms of service is still your responsibility.</p>

<h2>Other people's content</h2>
<p>The map and monster data comes from the game's files, through the public repository maplestory-wz-dumps. Monster pictures are loaded straight from maplestory.io, to show them and to recognise them on the screen, and are not stored here. A rights holder who wants content removed is welcome to <a href="{issues}">ask through the code repository</a>, and the request will be handled.</p>

<h2>Your song and your messages</h2>
<p>You choose the song, the webhook address and the message text. The rights in the song, and the content of the messages sent to your channel, are your responsibility.</p>

<h2>Source code</h2>
<p>The tool's source code is <a href="{repo}">open to read on GitHub</a>.</p>

<h2>Changes and availability</h2>
<p>The tool may change or stop working without notice. If these terms change, the date at the bottom of the page changes with them.</p>

<h2>Contact</h2>
<p><a href="{issues}">Open an issue in the code repository</a>.</p>`,
    },
  },

  accessibility: {
    he: {
      title: "הצהרת נגישות · Bossim",
      heading: "הצהרת נגישות",
      description: "הצהרת הנגישות של Bossim: מה נעשה כדי שהאתר יתאים ל-WCAG 2.1 ברמה AA ולתקן הישראלי 5568, המגבלות הידועות ואיך מדווחים על בעיה.",
      body: `
<p>חשוב לנו שכל אחד יוכל להשתמש ב-Bossim. האתר נבנה לפי הנחיות WCAG 2.1 ברמה AA, שעליהן מבוסס התקן הישראלי ת"י 5568.</p>

<h2>מה נעשה</h2>
<ul>
  <li>כל הפעולות אפשריות במקלדת, כולל סימון אזור על תמונת המסך: החצים מזיזים מלבן, Shift עם החצים משנה את גודלו ו-Enter מאשר. אפשר לסמן גם בשתי לחיצות, בלי גרירה.</li>
  <li>קישור "דלג לתוכן" בתחילת כל דף, וסימון ברור של המקום שבו נמצא המיקוד.</li>
  <li>מבנה שתוכנות הקראה (כמו NVDA ו-VoiceOver) מבינות: כותרות, אזורים, שם לכל כפתור, והודעות מצב והתראות שמוקראות בזמן אמת.</li>
  <li>ניגודיות צבעים ברמה AA, בערכה הכהה ובערכה הבהירה.</li>
  <li>הדף נשאר שמיש בהגדלה של 200% ובמסך ברוחב 320 פיקסלים, בלי גלילה לרוחב.</li>
  <li>כיבוד ההגדרה "הפחתת תנועה" של מערכת ההפעלה.</li>
  <li>שום מידע אינו נמסר בצבע בלבד: לכל מצב יש גם מילים או סמל.</li>
  <li>התראה נמסרת בכמה דרכים בו בזמן: שיר, הודעה כתובה בראש הדף, כותרת הלשונית, ולפי בחירה הודעת Discord.</li>
  <li>האתר זמין בעברית ובאנגלית.</li>
</ul>

<h2>מגבלות ידועות</h2>
<ul>
  <li>מהות הכלי היא ניתוח תמונה של משחק. תמונת המשחק והמסגרות שמצוירות עליה אינן מתוארות במילים, אבל כל מה שזוהה נמסר גם בטקסט: בשורת המצב, בכרטיסי הגלאים וביומן האירועים.</li>
  <li>הנגן של YouTube, אם בחרת בו, הוא רכיב של צד שלישי.</li>
  <li>שמות המפות והמפלצות מופיעים באנגלית, כמו במשחק.</li>
  <li>האתר נבדק בכלים אוטומטיים ובניווט מקלדת. הוא עדיין לא נבדק עם תוכנת הקראה, וגם לא על ידי בודק נגישות מוסמך.</li>
</ul>

<h2>נתקלת בבעיה?</h2>
<p>אם משהו באתר לא נגיש לך, נשמח לדעת ולתקן: <a href="{issues}">פתיחת פנייה במאגר הקוד</a>. האתר הוא פרויקט פרטי ללא מטרת רווח; הפניות נקראות על ידי מפעיל האתר.</p>`,
    },
    en: {
      title: "Accessibility statement · Bossim",
      heading: "Accessibility statement",
      description: "The accessibility statement of Bossim: what was done to meet WCAG 2.1 level AA, the known limits, and how to report a problem.",
      body: `
<p>We want everyone to be able to use Bossim. The site is built to the WCAG 2.1 guidelines at level AA, which the Israeli standard IS 5568 is based on.</p>

<h2>What was done</h2>
<ul>
  <li>Everything can be done with the keyboard, including marking an area on the screen picture: the arrows move a rectangle, Shift with the arrows sizes it and Enter accepts. An area can also be marked with two clicks, with no dragging.</li>
  <li>A "Skip to content" link at the start of every page, and a clear mark of where the focus is.</li>
  <li>A structure that screen readers understand: headings, regions, a name for every button, and status messages and alerts that are read out as they happen.</li>
  <li>Colour contrast at level AA, in the dark and in the light theme.</li>
  <li>The page stays usable at 200% zoom and on a screen 320 pixels wide, with no sideways scrolling.</li>
  <li>The operating system's "reduce motion" setting is respected.</li>
  <li>Nothing is told by colour alone: every state also has words or a symbol.</li>
  <li>An alert is given in several ways at once: a song, a written message at the top of the page, the tab's title and, if you choose, a Discord message.</li>
  <li>The site is available in Hebrew and in English.</li>
</ul>

<h2>Known limits</h2>
<ul>
  <li>The tool's whole purpose is analysing the picture of a game. The game picture and the frames drawn on it are not described in words, but everything that was detected is also given as text: in the status line, in the detector cards and in the event log.</li>
  <li>YouTube's player, if you choose it, is a third-party component.</li>
  <li>The names of maps and monsters appear in English, as in the game.</li>
  <li>The site was checked with automatic tools and with keyboard navigation. It has not yet been tested with a screen reader, nor by a certified accessibility auditor.</li>
</ul>

<h2>Found a problem?</h2>
<p>If something on the site is not accessible to you, we would like to know and fix it: <a href="{issues}">open an issue in the code repository</a>. The site is a private, non-profit project; issues are read by the site's operator.</p>`,
    },
  },
};

/** The page shown for an address that does not exist. Both languages on one page. */
export const NOT_FOUND = {
  title: "404 · Bossim",
  he: { heading: "הדף לא נמצא", text: "הכתובת הזאת לא קיימת באתר.", link: "לדף הכלי" },
  en: { heading: "Page not found", text: "This address does not exist on the site.", link: "To the tool" },
};
