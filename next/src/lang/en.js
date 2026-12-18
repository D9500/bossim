// English. Every text of the page is written in Hebrew, in the scripts and in
// the page's source (pages/app.html); this table gives its English, looked up
// by the Hebrew text. A {0}, {1}… stands for a value the code puts in, and may
// move in the sentence. test/logic.test.mjs fails when a text is missing here,
// and when an entry here is no longer used.

// ----- Texts the scripts write -----
export const SCRIPT = {
  "קורא מסך":
    "Screen Vision",
  "קורא את שם המפה מהמסך…":
    "Reading the map's name off the screen…",
  "השיתוף בוטל.":
    "Sharing was cancelled.",
  "לא ניתן להתחיל: {0}":
    "Could not start: {0}",
  "הדפדפן הזה לא תומך בשיתוף מסך. פתח את הדף ב-Chrome במחשב.":
    "This browser cannot share a screen. Open the page in Chrome on a computer.",
  "הקריאה נעצרה":
    "Reading stopped",
  "הקריאה נעצרה. המונים והיומן נשמרו עד שתאפס אותם.":
    "Reading stopped. The counters and the log are kept until you reset them.",
  "קודם שתף מסך או הפעל את מסך ההדגמה.":
    "First share a screen or start the demo screen.",
  "\"{0}\" נוסף.":
    "\"{0}\" was added.",
  "הדוגמה גדולה מדי (עד {0} פיקסלים לצד). סמן פריט קטן יותר.":
    "The sample is too big (up to {0} pixels a side). Mark a smaller item.",
  "שם הגלאי":
    "Detector name",
  "למחוק?":
    "Delete?",
  "מחק את הגלאי":
    "Delete the detector",
  "לחץ שוב כדי למחוק את הגלאי":
    "Press again to delete the detector",
  "עכשיו על המסך":
    "On screen now",
  "נוספו מאז ההתחלה":
    "Added since the start",
  "פעמים שעבר את הסף":
    "Times over the threshold",
  "הדוגמה שסומנה":
    "The marked sample",
  "דיוק התאמה":
    "Match accuracy",
  "תיקון ידני להגדלת המשחק":
    "Manual fix for the game's zoom",
  "לא לספור שוב במשך":
    "Do not count again for",
  "{0} שנ׳":
    "{0} s",
  "להתעלם משחקנים (לפי תג השם שמתחתם)":
    "Ignore players (by the name tag under them)",
  "צליל כששחקן מגיע או עוזב":
    "A sound when a player arrives or leaves",
  "גדול מהרגיל לפחות ב-":
    "Bigger than regular by at least",
  "כיוונון עדין":
    "Fine tuning",
  "הצבע שנבחר":
    "The chosen colour",
  "טווח צבע":
    "Colour range",
  "סף לספירה":
    "Counting threshold",
  "נגן את השיר כשנספר":
    "Play the song when counted",
  "לומד את הגודל הרגיל: {0} מתוך {1} דברים שזזים. עד אז לא נספר דבר.":
    "Learning the regular size: {0} of {1} moving things. Nothing is counted until then.",
  "לומד את הרקע מחדש":
    "Learning the background again",
  "המשחק מוגדל פי {0}":
    "The game is drawn {0}× bigger",
  "גודל רגיל על המסך: {0}":
    "Regular size on screen: {0}",
  "נספר מ-{0}":
    "Counted from {0}",
  "שחקנים על המסך: {0}":
    "Players on screen: {0}",
  "חריג":
    "Outlier",
  "שחקן":
    "Player",
  " · שחקנים על המסך: {0}":
    " · Players on screen: {0}",
  "גודל המסך המשותף השתנה מאז שסומנה הדוגמה. מחק את הגלאי וסמן מחדש.":
    "The shared screen's size changed since the sample was marked. Delete the detector and mark again.",
  "{0} · {1} בדיקות בשנייה · {2} אלפיות שנייה לבדיקה":
    "{0} · {1} checks a second · {2} ms a check",
  "שחקן הגיע":
    "A player arrived",
  "שחקן עזב":
    "A player left",
  "{0} מהשרת של נתוני המפות":
    "{0} from the map data server",
  "מפה חדשה בעדכון האחרון של המשחק":
    "A new map in the game's latest update",
  "המפלצות כאן השתנו בעדכון האחרון של המשחק":
    "The monsters here changed in the game's latest update",
  "יש {0} מפות בשם הזה. ":
    "There are {0} maps with this name. ",
  "לא נמצאו גדלים למפלצות.":
    "No monster sizes were found.",
  "יש כאן רק בוס, והוא קנה המידה: {0} פיקסלים.":
    "There is only a boss here, and it is the yardstick: {0} pixels.",
  "הגדולה מבין הרגילות: {0} פיקסלים.":
    "The biggest regular monster: {0} pixels.",
  "ייספר כחריג גודל כשיופיע על המסך: {0}.":
    "Counted as a size outlier when it shows up on screen: {0}.",
  "נחשב מפלצת רגילה, לפי בחירתך: {0}.":
    "A regular monster, by your choice: {0}.",
  "אין מפלצות במפה הזאת לפי הנתונים, לכן הגודל הרגיל נלמד מהמסך.":
    "The data lists no monsters on this map, so the regular size is learned from the screen.",
  "מפה: {0}":
    "Map: {0}",
  "מחפש את שם המפה על המסך…":
    "Looking for the map's name on the screen…",
  ", עדכון {0}.":
    ", update of {0}.",
  "נתוני מפות ומפלצות של Classic World: ":
    "Classic World map and monster data: ",
  "תמונות המפלצות מוצגות ישירות מ-":
    "Monster pictures are shown straight from ",
  ". למפלצת בלי תמונה שם מוצגת דמות מצוירת.":
    ". A monster with no picture there gets a drawn figure.",
  "עוד לא נקרא":
    "Not read yet",
  "מה חדש במשחק":
    "What's new in the game",
  "נתוני המשחק: עדכון {0}{1}":
    "Game data: update of {0}{1}",
  "ההודעה נשלחה.":
    "The message was sent.",
  "השליחה כבויה.":
    "Sending is off.",
  "הכתובת אינה כתובת webhook של Discord.":
    "The address is not a Discord webhook address.",
  "לא נשלח: עוד לא עבר זמן השקט מההודעה הקודמת.":
    "Not sent: the quiet time since the last message has not passed.",
  "לא הוגדר.":
    "Not set up.",
  "הכתובת אינה תקינה.":
    "The address is not valid.",
  "פעיל{0}.":
    "On{0}.",
  ", עם צילומי המסך":
    ", with the screenshots",
  "מוגדר, כבוי.":
    "Set up, off.",
  "השליחה נכשלה ({0}). בדוק שהכתובת עדיין קיימת.":
    "Sending failed ({0}). Check that the address still exists.",
  "מסך הדגמה: לא נשלחת הודעה ל-Discord":
    "Demo screen: no message is sent to Discord",
  "נשלחה הודעה ל-Discord":
    "A message was sent to Discord",
  "Discord: עוד בזמן השקט, לא נשלחה הודעה":
    "Discord: still in the quiet time, no message sent",
  "ההודעה ל-Discord לא נשלחה":
    "The Discord message was not sent",
  "הכתובת נשמרה בדפדפן הזה בלבד.":
    "The address is saved in this browser only.",
  "בדיקה":
    "Test",
  "ביומן האירועים בלבד":
    "in the event log only",
  "לתיקיית ההורדות":
    "to the Downloads folder",
  "לתיקייה \"{0}\"":
    "to the folder \"{0}\"",
  "התיקייה \"{0}\" מחכה לאישור גישה":
    "the folder \"{0}\" is waiting for access approval",
  "עוד לא נבחרה תיקייה":
    "no folder chosen yet",
  "כל {0} שנ׳ למשך {1} שנ׳, {2}.{3}":
    "Every {0} s for {1} s, {2}.{3}",
  " צולמו {0}.":
    " {0} taken.",
  "כבוי.":
    "Off.",
  "הצילומים מופיעים ביומן האירועים ונמחקים כשהדף נסגר. לחיצה על צילום פותחת אותו בגודל מלא.":
    "The screenshots appear in the event log and are deleted when the page closes. Clicking one opens it full size.",
  "כל צילום יורד כקובץ לתיקיית ההורדות. Chrome עשוי לבקש אישור להורדת כמה קבצים.":
    "Every screenshot is downloaded as a file to the Downloads folder. Chrome may ask you to allow several downloads.",
  "כל צילום נשמר כקובץ בתיקייה \"{0}\".":
    "Every screenshot is saved as a file in the folder \"{0}\".",
  "נבחרה התיקייה \"{0}\", אבל הדפדפן מבקש לאשר שוב את הגישה אליה. עד אז הצילומים נשמרים רק ביומן.":
    "The folder \"{0}\" is chosen, but the browser asks to approve access to it again. Until then screenshots are kept in the log only.",
  "עוד לא נבחרה תיקייה. עד שתבחר, הצילומים נשמרים רק ביומן.":
    "No folder chosen yet. Until you choose one, screenshots are kept in the log only.",
  "צילום נשמר בתיקייה":
    "Screenshot saved to the folder",
  "צילום ירד לתיקיית ההורדות":
    "Screenshot downloaded to Downloads",
  "צילום ביומן בלבד":
    "Screenshot in the log only",
  "צילום ביומן בלבד (אין גישה לתיקייה)":
    "Screenshot in the log only (no access to the folder)",
  "אין עדיין תמונה לצלם. שתף מסך קודם.":
    "There is no picture to capture yet. Share a screen first.",
  "צילומי מסך: {0} עד עכשיו":
    "Screenshots: {0} so far",
  "📷 {0} · {1} · צילום {2}":
    "📷 {0} · {1} · screenshot {2}",
  "מפה לא מזוהה":
    "Unknown map",
  "לא ניתן לבחור תיקייה: {0}":
    "Could not choose a folder: {0}",
  "מצלם כל {0} שנ׳ למשך {1} שנ׳":
    "Capturing every {0} s for {1} s",
  "מפלצת גדולה הופיעה (על המסך: {0})":
    "A big monster appeared (on screen: {0})",
  "על המסך עכשיו: {0}":
    "On screen now: {0}",
  "החריג כבר לא על המסך":
    "The outlier is no longer on screen",
  "מ-{0} ל-{1}":
    "from {0} to {1}",
  "עלה מעל הסף ({0}{1})":
    "rose above the threshold ({0}{1})",
  "ירד מתחת לסף ({0}{1})":
    "fell below the threshold ({0}{1})",
  " · נספרו \u2066+{0}\u2069":
    " · counted \u2066+{0}\u2069",
  "לא ניתן לטעון את הנגן של יוטיוב":
    "Could not load the YouTube player",
  "הקישור אינו תקין.":
    "The link is not valid.",
  "הסרטון לא ניתן לניגון כאן.":
    "This video cannot be played here.",
  "הסרטון לא נמצא או שהוסר.":
    "The video was not found or was removed.",
  "בעל הסרטון לא מאפשר לנגן אותו מחוץ ליוטיוב. בחר סרטון אחר או קובץ.":
    "The video's owner does not allow playing it outside YouTube. Choose another video or a file.",
  "טוען את הנגן של יוטיוב…":
    "Loading the YouTube player…",
  "יוטיוב: {0}":
    "YouTube: {0}",
  "יוטיוב החזיר שגיאה {0}.":
    "YouTube returned error {0}.",
  "נספר חריג, אבל עוד לא נבחר שיר להתראה.":
    "An outlier was counted, but no alert song has been chosen yet.",
  "הדפדפן חסם את השמע. לחץ פעם אחת על כפתור הנגינה כדי לאפשר אותו.":
    "The browser blocked the sound. Press the play button once to allow it.",
  "לא זוהה סרטון יוטיוב בקישור הזה.":
    "No YouTube video was recognised in this link.",
  "ספירת תבנית":
    "Template count",
  "סופר כמה פעמים דוגמה שסימנת מופיעה באזור":
    "Counts how many times a sample you marked appears in the area",
  "אחוז צבע":
    "Colour share",
  "מודד איזה חלק מהאזור בצבע שבחרת (למשל מד חיים)":
    "Measures what share of the area has the colour you chose (a health bar, for example)",
  "שינוי":
    "Change",
  "מודד כמה מהאזור השתנה מאז הבדיקה הקודמת":
    "Measures how much of the area changed since the last check",
  "חריג גודל":
    "Size outlier",
  "סופר כל דבר זז שגדול מהמפלצות הרגילות במפה באחוז שנקבע":
    "Counts every moving thing that is bigger than the map's regular monsters by the set percentage",
  "חריגים שנספרו":
    "Outliers counted",
  "לומד את הרקע":
    "Learning the background",
  "המסך זז, לומד את הרקע מחדש":
    "The screen moved, learning the background again",
  "לפי המפלצות של המפה ({0})":
    "by the map's monsters ({0})",
  "לפי המפה ולפי מה שנראה על המסך":
    "by the map and by what is seen on screen",
  "לפי מה שנראה על המסך":
    "by what is seen on screen",
  "המשחק מוגדל פי {0} על המסך. ":
    "The game is drawn {0}× bigger on screen. ",
  "גודל רגיל: {0} פיקסלים, {1}. חריג מ-{2}{3}":
    "Regular size: {0} pixels, {1}. Outlier from {2}{3}",
  ". הבוס {0} נספר מגודל {1}":
    ". The boss {0} counts from {1}",
  ". הבוס {0} קרוב בגודלו למפלצות הרגילות, ולכן נספר רק כשהוא גדול מהרגיל באחוז שנקבע":
    ". The boss {0} is close in size to the regular monsters, so it counts only when it is bigger than regular by the set percent",
  ". הבוס של המפה ייספר לפי גודלו כשיתברר בכמה המשחק מוגדל על המסך":
    ". The map's boss will count by its own size once it is known how much bigger the game is drawn on screen",
  "לומד מה הגודל הרגיל ({0}/{1}). עד אז לא נספר דבר":
    "Learning the regular size ({0}/{1}). Nothing is counted until then",
  "המסך לא משותף":
    "No screen shared",
  "מחכה לסימון אזור":
    "Waiting for an area to be marked",
  "לומד את הגודל הרגיל":
    "Learning the regular size",
  "שומר על המפה":
    "Watching the map",
  "מפלצת גדולה הופיעה!":
    "A big monster appeared!",
  "מסך ההדגמה פועל":
    "The demo screen is running",
  "המסך משותף":
    "The screen is shared",
  "התמונה נקראת במחשב הזה בלבד.":
    "The picture is read on this computer only.",
  "שתף את חלון המשחק":
    "Share the game window",
  "התמונה נקראת במחשב הזה בלבד, דבר לא נשלח.":
    "The picture is read on this computer only; nothing is sent.",
  "זיהוי המפה":
    "Recognising the map",
  "שם המפה נקרא מהמסך.":
    "The map's name is read off the screen.",
  "המפלצות והגדלים שלהן נטענו.":
    "Its monsters and their sizes are loaded.",
  "הזיהוי האוטומטי כבוי":
    "Automatic recognition is off",
  "בחר מפה ידנית, או הפעל שוב את הזיהוי בכרטיס המפה.":
    "Pick a map by hand, or turn recognition back on in the map card.",
  "המפה לא זוהתה":
    "The map was not recognised",
  "אפשר לבחור אותה ידנית. גם בלי מפה, הגודל הרגיל נלמד מהמסך.":
    "You can pick it by hand. Even without a map, the regular size is learned from the screen.",
  "מזהה את המפה…":
    "Recognising the map…",
  "קורא את השם מהפינה השמאלית העליונה.":
    "Reading the name from the top-left corner.",
  "סימון אזור הציד":
    "Marking the hunting area",
  "מלבן סביב המקום שבו המפלצות מופיעות.":
    "A rectangle around the place where the monsters appear.",
  "האזור מסומן":
    "The area is marked",
  "אפשר למחוק ולסמן מחדש בכרטיס הגלאי.":
    "You can delete it and mark again in the detector's card.",
  "סמן מלבן על התמונה":
    "Mark a rectangle on the picture",
  "סמן את האזור שבו המפלצות מופיעות. Esc מבטל.":
    "Mark the area where the monsters appear. Esc cancels.",
  "סמן את אזור הציד":
    "Mark the hunting area",
  "לימוד ושמירה":
    "Learning and watching",
  "קודם נלמד הגודל הרגיל, ואז מתחילה השמירה.":
    "First the regular size is learned, then the watch begins.",
  "שומר":
    "Watching",
  "נספר כל מה שגדול מ-{0} פיקסלים על המסך.":
    "Anything bigger than {0} pixels on screen is counted.",
  "חריג גודל ייספר ברגע שיופיע.":
    "A size outlier is counted as soon as it appears.",
  "עד שהלימוד מסתיים לא נספר דבר.":
    "Nothing is counted until learning is done.",
  "שתף מסך":
    "Share screen",
  "בחר מפה":
    "Pick a map",
  "סמן אזור":
    "Mark an area",
  "התקדמות הלימוד":
    "Learning progress",
  "שלב {0} מתוך {1}":
    "Step {0} of {1}",
  "עוד לא זוהתה מפה":
    "No map recognised yet",
  "השם נקרא מהמסך המשותף":
    "The name is read off the shared screen",
  "אין בוס קבוע במפה הזאת לפי נתוני המשחק. כל מה שגדול מהרגיל ב-{0}% ומעלה ייספר.":
    "The game data lists no regular boss on this map. Anything bigger than regular by {0}% or more is counted.",
  "אין במפה מפלצות רגילות, לכן הבוס עצמו משמש קנה מידה: לפי הגודל בלבד הוא לא ייספר":
    "The map has no regular monsters, so the boss itself is the yardstick: by size alone it will not be counted",
  "גודל הבוס לא ידוע":
    "The boss's size is unknown",
  "גדול מהרגילות ב-{0}% לפחות, מעל הסף של {1}%":
    "At least {0}% bigger than the regular ones, over the {1}% threshold",
  "גדול מהרגילות רק ב-{0}%, מתחת לסף של {1}%":
    "Only {0}% bigger than the regular ones, under the {1}% threshold",
  "הבוס של המפה":
    "The map's boss",
  "רמה {0}":
    "Level {0}",
  "{0} פיקסלים":
    "{0} pixels",
  "גודל רגיל":
    "Regular size",
  "נספר מכאן (\u2066+{0}%\u2069)":
    "Counted from here (\u2066+{0}%\u2069)",
  "המפלצות של המפה ביחס הגודל האמיתי ביניהן. מה שעובר את הקו העליון, ברוחב ובגובה, נספר.":
    "The map's monsters at their true size relative to each other. Whatever passes the top line, in width and in height, is counted.",
  "{0}% מהגודל שממנו נספר":
    "{0}% of the size counting starts from",
  "בוס":
    "Boss",
  "גודל לא ידוע":
    "size unknown",
  "בוס, קנה המידה במפה הזאת":
    "boss, the yardstick on this map",
  "בוס, נחשב רגיל לפי בחירתך":
    "boss, regular by your choice",
  "נחשב מפלצת רגילה לפי בחירתך: הופעתו לא תפעיל התראה":
    "A regular monster by your choice: it will not set off an alert when it shows up",
  "לספור כחריג גודל":
    "Count as a size outlier",
  "{0} במפה":
    "{0} on the map",
  "בחר את המפה {0}":
    "Pick the map {0}",
  "{0}{1}. אפשר לבחור מפה ידנית.":
    "{0}{1}. You can pick a map by hand.",
  "תיבת שם המפה נמצאה, אבל השם לא זוהה":
    "The map name box was found, but the name was not recognised",
  "תיבת שם המפה לא נמצאה בפינה השמאלית העליונה":
    "The map name box was not found in the top-left corner",
  " (נקרא: \"{0}\")":
    " (read: \"{0}\")",
  "קריאת שם המפה נכשלה: {0}":
    "Reading the map's name failed: {0}",
  "טוען את המפלצות של {0}…":
    "Loading the monsters of {0}…",
  "טעינת נתוני המפה נכשלה: {0}":
    "Loading the map's data failed: {0}",
  "לא נמצאה מפה בשם \"{0}\".":
    "No map named \"{0}\" was found.",
  "🚨 {name}: מפלצת גדולה הופיעה ב-{map}!":
    "🚨 {name}: a big monster appeared in {map}!",
  "סמל {0}":
    "{0} emblem",
  "סמל מפה":
    "Map emblem",
  "צילום מסך {0}":
    "Screenshot {0}",
  "פתח בגודל מלא":
    "Open full size",
  "ממש עכשיו":
    "just now",
  "לפני {0} שניות":
    "{0} seconds ago",
  "לפני דקה":
    "a minute ago",
  "לפני {0} דקות":
    "{0} minutes ago",
  "השיר הושתק":
    "The song was muted",
  "השתק את השיר":
    "Mute the song",
  "סגור את ההתראה":
    "Close the alert",
  "סגור":
    "Close",
  "מפלצת גדולה הופיעה! ({0} פעמים)":
    "A big monster appeared! ({0} times)",
  "השיר מתנגן":
    "The song is playing",
  "מפה חדשה אחת":
    "one new map",
  "{0} מפות חדשות":
    "{0} new maps",
  "שינוי מפלצות במפה אחת":
    "monsters changed on one map",
  "שינוי מפלצות ב-{0} מפות":
    "monsters changed on {0} maps",
  "מפלצת חדשה אחת":
    "one new monster",
  "{0} מפלצות חדשות":
    "{0} new monsters",
  "נתוני המשחק הם מעדכון {0}. אין עדיין עדכון קודם להשוות אליו.":
    "The game data is from the update of {0}. There is no earlier update to compare with yet.",
  "נתוני המשחק לא נטענו.":
    "The game data was not loaded.",
  "עדכון המשחק מ-{0}, בהשוואה לעדכון מ-{1}. הרשימה נבנית לבד, מתוך קובצי המשחק, בכל פעם שהמשחק מתעדכן.":
    "The game update of {0}, compared with the update of {1}. The list builds itself from the game's files every time the game is updated.",
  "מפות חדשות":
    "New maps",
  "מפות ששמן השתנה":
    "Renamed maps",
  " · קודם: {0}":
    " · was: {0}",
  "מפות שהמפלצות בהן השתנו":
    "Maps whose monsters changed",
  "מפות שהוסרו":
    "Removed maps",
  "מפלצות חדשות":
    "New monsters",
  "בעדכון הזה לא השתנו מפות או מפלצות.":
    "Nothing about maps or monsters changed in this update.",
  "{0}: סמן על התמונה את האזור שבו לחפש. אפשר בגרירה, בשתי לחיצות בפינות נגדיות, או במקלדת: החצים מזיזים מלבן, Shift עם החצים משנה את גודלו ו-Enter מאשר. Esc מבטל.":
    "{0}: mark on the picture the area to look in. Drag, click two opposite corners, or use the keyboard: the arrows move a rectangle, Shift with the arrows sizes it and Enter accepts. Esc cancels.",
  "האזור קטן מדי. סמן מלבן גדול יותר.":
    "The area is too small. Mark a bigger rectangle.",
  "עכשיו סמן, צמוד ככל האפשר, פריט אחד לדוגמה. אותו המערכת תספור.":
    "Now mark, as tightly as you can, one sample item. That is what will be counted.",
  "עכשיו לחץ על התמונה בנקודה שבה מופיע הצבע למדידה. במקלדת: החצים מזיזים את הסמן ו-Enter בוחר.":
    "Now click the picture at a point that shows the colour to measure. With the keyboard: the arrows move the pointer and Enter picks.",
  "סימון אזור על תמונת המסך המשותף":
    "Marking an area on the picture of the shared screen",
  "תמונת המסך המשותף, עם מסגרות סביב מה שזוהה":
    "The picture of the shared screen, with frames around what was detected",
  "פינה אחת נקבעה. לחץ עכשיו בפינה הנגדית.":
    "One corner is set. Now click the opposite corner.",
  "מעבר לשפה אחרת פותח את הדף מחדש ועוצר את שיתוף המסך. ההגדרות נשמרות. להמשיך?":
    "Changing language reopens the page and stops the screen share. Your settings are kept. Continue?",
  "he-IL":
    "en-GB",
};

// ----- Texts of the page's source alone (a text the scripts use too is above) -----
export const PAGE = {
  "מספר הגרסה שנטענה בדפדפן":
    "The release the browser loaded",
  "מסך משחק מדומה, לנסות בלי משחק":
    "A simulated game screen, to try without the game",
  "מסך הדגמה":
    "Demo screen",
  "עצור":
    "Stop",
  "הצג או הסתר את מדריך השלבים":
    "Show or hide the step guide",
  "מדריך השלבים":
    "Step guide",
  "הגדרות תצוגה":
    "Display settings",
  "המסך המשותף":
    "The shared screen",
  "שלבי ההפעלה":
    "Setup steps",
  "עוד אין תמונה":
    "No picture yet",
  "שתף את חלון המשחק, והדף יתריע כשמופיעה במפה מפלצת גדולה בהרבה מהאחרות.":
    "Share the game window, and the page will alert you when a monster much bigger than the rest appears on the map.",
  "נסה במסך הדגמה":
    "Try the demo screen",
  "מקרא המסגרות על התמונה":
    "Key to the frames on the picture",
  "דבר שזז באזור":
    "Something moving in the area",
  "חריג שנספר":
    "A counted outlier",
  "שחקן, לא נספר":
    "A player, not counted",
  "יומן אירועים":
    "Event log",
  "אפס מונים":
    "Reset counters",
  "ייצוא JSON":
    "Export JSON",
  "עוד לא נרשמו אירועים. התראות, צילומים, שחקנים שהגיעו ומעברי מפה יופיעו כאן.":
    "No events yet. Alerts, screenshots, players who arrived and map changes will appear here.",
  "המפה הנוכחית":
    "Current map",
  "לקרוא את שם המפה מהמסך המשותף":
    "Read the map's name off the shared screen",
  "זיהוי אוטומטי":
    "Automatic recognition",
  "שם המפה ייקרא מהמסך אחרי שתשתף אותו.":
    "The map's name will be read off the screen once you share it.",
  "המפלצות במפה":
    "Monsters on this map",
  "בחירה ידנית: שם מפה באנגלית":
    "Pick by hand: type a map's name",
  "שם מפה לבחירה ידנית":
    "Map name, to pick by hand",
  "בחר":
    "Pick",
  "מפות הבוסים":
    "Boss maps",
  "גלאים":
    "Detectors",
  "גלאים נוספים":
    "More detectors",
  "מה קורה כשנספר חריג":
    "What happens when an outlier is counted",
  "שיר":
    "Song",
  "עוד לא נבחר שיר.":
    "No song chosen yet.",
  "נגן את השיר לבדיקה":
    "Play the song as a test",
  "נגן לבדיקה":
    "Play as a test",
  "השהה את השיר":
    "Pause the song",
  "השהה":
    "Pause",
  "קישור לשיר ביוטיוב":
    "Link to a song on YouTube",
  "חבר":
    "Connect",
  "קובץ":
    "File",
  "קובץ שמע לשיר ההתראה":
    "File: audio for the alert song",
  "צילומי מסך":
    "Screenshots",
  "הגדרות":
    "Settings",
  "הודעה ב-Discord":
    "Discord message",
  "צילומי מסך בזמן התראה":
    "Screenshots during an alert",
  "ברגע שנספר חריג נשמר צילום של המסך המשותף, ואחריו צילום נוסף בכל מרווח, עד סוף זמן הפעולה.":
    "The moment an outlier is counted a screenshot of the shared screen is saved, then another at every interval, until the running time ends.",
  "לצלם כשנספר חריג":
    "Take screenshots when an outlier is counted",
  "צילום כל":
    "A screenshot every",
  "שניות":
    "seconds",
  "למשך":
    "For",
  "סוג הקובץ":
    "File type",
  "JPEG (קטן)":
    "JPEG (small)",
  "PNG (חד)":
    "PNG (sharp)",
  "היכן לשמור":
    "Where to save",
  "ביומן האירועים בלבד (זמני: נמחק כשסוגרים או מרעננים את הדף)":
    "In the event log only (temporary: deleted when the page is closed or refreshed)",
  "בתיקייה במחשב שאבחר (קבוע)":
    "In a folder on the computer that I choose (permanent)",
  "בתיקיית ההורדות של הדפדפן (קבוע)":
    "In the browser's Downloads folder (permanent)",
  "בחר תיקייה במחשב":
    "Choose a folder on the computer",
  "אשר שוב גישה לתיקייה":
    "Approve access to the folder again",
  "צלם עכשיו לבדיקה":
    "Take one now as a test",
  "הודעה לחברים ב-Discord":
    "A message to friends on Discord",
  "כשנספר חריג, תישלח הודעה לערוץ. צור webhook בהגדרות הערוץ (Integrations) והדבק כאן את הכתובת. היא נשמרת רק בדפדפן הזה.":
    "When an outlier is counted, a message is sent to the channel. Create a webhook in the channel's settings (Integrations) and paste its address here. It is kept in this browser only.",
  "כתובת ה-webhook":
    "Webhook address",
  "נוסח ההודעה":
    "Message text",
  "אפשר להשתמש ב-{name}, {map}, {count}, {time}":
    "You can use {name}, {map}, {count}, {time}",
  "אפשר לשלב: {name}, {map}, {count}, {time}":
    "You can include: {name}, {map}, {count}, {time}",
  "לשלוח הודעה כשנספר חריג":
    "Send a message when an outlier is counted",
  "לתייג את מי שמחובר (@here)":
    "Mention whoever is online (@here)",
  "לצרף כל צילום מסך כהודעה (לפי מרווחי הצילום)":
    "Attach every screenshot as a message (at the screenshot interval)",
  "לשלוח גם כשרץ מסך ההדגמה (לבדיקות בלבד; כבוי: ההדגמה לא מטרידה את החברים)":
    "Send while the demo screen runs too (for tests only; off: the demo does not bother your friends)",
  "שקט בין הודעות":
    "Quiet time between messages",
  "שלח הודעת בדיקה":
    "Send a test message",
  "ערכת צבעים":
    "Colour theme",
  "לפי המחשב":
    "Same as the computer",
  "כהה":
    "Dark",
  "בהירה":
    "Light",
  "בדיקות בשנייה":
    "Checks a second",
  "להציג תמונות של המפלצות (נטענות מ-maplestory.io)":
    "Show pictures of the monsters (loaded from maplestory.io)",
  "עד שהשמירה מתחילה":
    "Until the watch begins",
  "מוצג תמיד":
    "Always shown",
  "מוסתר":
    "Hidden",
  "סמלי הערים":
    "Town emblems",
  "הבוסים של המשחק לפי נתוני המשחק העדכניים. לחיצה על בוס בוחרת את המפה שלו, כמו בחירה ידנית.":
    "The game's bosses, by the latest game data. Clicking a boss picks its map, the same as picking by hand.",
};

export default { ...SCRIPT, ...PAGE };
