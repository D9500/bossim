// English. Every text of the page is written in Hebrew, in the scripts and in
// the page's source (pages/app.html); this table gives its English, looked up
// by the Hebrew text. A {0}, {1}… stands for a value the code puts in, and may
// move in the sentence. test/logic.test.mjs fails when a text is missing here,
// and when an entry here is no longer used.

// ----- Texts the scripts write -----
export const SCRIPT = {
  "הפעל את התנועה בציור":
    "Start the motion in the picture",
  "עצור את התנועה בציור":
    "Stop the motion in the picture",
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
  "הבוס נחשב על המסך עוד":
    "The boss counts as on screen for another",
  "אותו בוס שיצא מהפריים וחזר: התראה חדשה רק אחרי":
    "The same boss left the picture and came back: a new alert only after",
  "{0} דק׳":
    "{0} min",
  "הבוס חזר לפריים, בלי התראה נוספת: {0}":
    "The boss is back in the picture, no further alert: {0}",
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
  "לומד את הרקע מחדש":
    "Learning the background again",
  "המשחק מוגדל פי {0}":
    "The game is drawn {0}× bigger",
  "גודל רגיל על המסך: {0}":
    "Regular size on screen: {0}",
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
  "{0} מהשרת של נתוני המפות":
    "{0} from the map data server",
  "מפה חדשה בעדכון האחרון של המשחק":
    "A new map in the game's latest update",
  "המפלצות כאן השתנו בעדכון האחרון של המשחק":
    "The monsters here changed in the game's latest update",
  "יש {0} מפות בשם הזה. ":
    "There are {0} maps with this name. ",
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
  "בודק באיזה גודל המשחק מוצג על המסך":
    "Checking how big the game is drawn on the screen",
  "המשחק מוגדל פי {0} על המסך. ":
    "The game is drawn {0}× bigger on screen. ",
  ". הבוס {0} נספר מגודל {1}":
    ". The boss {0} counts from {1}",
  ". הבוס {0} קרוב בגודלו למפלצות הרגילות, ולכן נספר רק כשהוא גדול מהרגיל באחוז שנקבע":
    ". The boss {0} is close in size to the regular monsters, so it counts only when it is bigger than regular by the set percent",
  ". הבוס של המפה ייספר לפי גודלו כשיתברר בכמה המשחק מוגדל על המסך":
    ". The map's boss will count by its own size once it is known how much bigger the game is drawn on screen",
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
  "שומר":
    "Watching",
  "נספר כל מה שגדול מ-{0} פיקסלים על המסך.":
    "Anything bigger than {0} pixels on screen is counted.",
  "חריג גודל ייספר ברגע שיופיע.":
    "A size outlier is counted as soon as it appears.",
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
  "גודל הבוס לא ידוע":
    "The boss's size is unknown",
  "הבוס של המפה":
    "The map's boss",
  "רמה {0}":
    "Level {0}",
  "{0} פיקסלים":
    "{0} pixels",
  "גודל רגיל":
    "Regular size",
  "{0}% מהגודל שממנו נספר":
    "{0}% of the size counting starts from",
  "בוס":
    "Boss",
  "גודל לא ידוע":
    "size unknown",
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
  "מכין את מסך ההדגמה…":
    "Preparing the demo screen…",
  "להתריע גם לפי גודל בלבד, בלי אימות לפי תמונה (פחות מדויק)":
    "Also alert by size alone, without checking the picture (less accurate)",
  "נגן את השיר בהתראה":
    "Play the song on an alert",
  "לומד את הגודל הרגיל: {0} מתוך {1} דברים שזזים. עד אז לא נספר דבר לפי גודל.":
    "Learning the regular size: {0} of {1} moving things. Nothing is counted by size until then.",
  "מחפש לפי התמונה: {0}":
    "Looking by picture for: {0}",
  "טוען את תמונות הבוס":
    "Loading the boss's pictures",
  "אין בוס לחפש לפי תמונה":
    "No boss to look for by picture",
  "מפלצת רגילה: {0}":
    "Regular monster: {0}",
  "הזיהוי לפי תמונה אומת על המסך הזה":
    "Recognition by picture is confirmed on this screen",
  "לפי גודל נספר מ-{0}":
    "By size, counted from {0}",
  "הצגת התמונות כבויה, ולכן הבוס לא יזוהה. אפשר להפעיל אותה בהגדרות התצוגה.":
    "Pictures are switched off, so the boss will not be recognised. You can switch them on in the display settings.",
  "תמונות הבוס לא נטענו מ-maplestory.io. הדף ינסה שוב בעוד חצי דקה.":
    "The boss's pictures did not load from maplestory.io. The page will try again in half a minute.",
  "לבוס של המפה אין תמונה במאגר, ולכן אי אפשר לאמת אותו. אפשר לסמן כאן התראה לפי גודל.":
    "The map's boss has no picture in the data, so it cannot be verified. You can tick the alert by size here.",
  "הבוס של המפה: {0}. ההתראה מופעלת כשהוא מזוהה על המסך לפי התמונה שלו.":
    "The map's boss: {0}. The alert goes off when it is recognised on screen by its picture.",
  "ההתראה כבויה, לפי בחירתך: {0}.":
    "The alert is off, by your choice: {0}.",
  "אין בוס במפה הזאת לפי נתוני המשחק, ולכן לא תופעל כאן התראה.":
    "The game data lists no boss on this map, so no alert will go off here.",
  "אין מפלצות במפה הזאת לפי נתוני המשחק.":
    "The game data lists no monsters on this map.",
  "בוס לדוגמה":
    "Sample boss",
  "הבוס הופיע, מאומת לפי התמונה: {0}":
    "The boss appeared, verified by its picture: {0}",
  "הבוס כבר לא על המסך":
    "The boss is no longer on screen",
  "הופעלה התראה, אבל עוד לא נבחר לה שיר.":
    "An alert went off, but no song has been chosen for it yet.",
  "התראת בוס":
    "Boss alert",
  "מתריע כשהבוס של המפה מופיע, אחרי אימות לפי התמונה שלו. מפלצות רגילות מזוהות ולא מפעילות התראה":
    "Alerts when the map's boss appears, after verifying it by its picture. Regular monsters are recognised and do not set off an alert",
  "התראות שנספרו":
    "Alerts counted",
  "על המסך עכשיו, מאומת לפי התמונה: {0}":
    "On screen now, verified by its picture: {0}",
  "טוען את התמונות של {0}":
    "Loading the pictures of {0}",
  "הצגת התמונות כבויה בהגדרות התצוגה, ולכן אין זיהוי לפי תמונה":
    "Pictures are switched off in the display settings, so nothing is recognised by picture",
  "אין תמונה של {0}, הוא נספר לפי גודל בלבד":
    "There is no picture of {0}; it is counted by size alone",
  "אין תמונה של {0}, ולכן אין עליו התראה":
    "There is no picture of {0}, so there is no alert for it",
  "המפה לא ידועה, ולכן אין בוס לחפש":
    "The map is not known, so there is no boss to look for",
  "ההתראה על {0} כבויה לפי בחירתך":
    "The alert for {0} is off by your choice",
  "אין בוס במפה הזאת לפי נתוני המשחק, ולכן אין על מה להתריע":
    "The game data lists no boss on this map, so there is nothing to alert about",
  "מפלצות רגילות שזוהו עכשיו: {0}":
    "Regular monsters recognised now: {0}",
  "אף מפלצת לא זוהתה כאן לפי תמונה. אם יש מפלצות על המסך, המשחק כנראה מוצג בגודל אחר, ואז גם הבוס לא יזוהה":
    "No monster was recognised here by its picture. If there are monsters on screen, the game is probably shown at another size, and then the boss will not be recognised either",
  "לפי גודל: גודל רגיל {0} פיקסלים, {1}. נספר מ-{2}{3}":
    "By size: regular size {0} pixels, {1}. Counted from {2}{3}",
  "לומד מה הגודל הרגיל ({0}/{1}). עד אז לא נספר דבר לפי גודל":
    "Learning the regular size ({0}/{1}). Nothing is counted by size until then",
  "אין מפה, אין בוס לחפש":
    "No map, no boss to look for",
  "המפה לא ידועה":
    "The map is not known",
  "בלי מפה אין בוס לחפש. בחר אותה ידנית בכרטיס המפה.":
    "Without a map there is no boss to look for. Pick it by hand in the map card.",
  "אין בוס במפה הזאת":
    "No boss on this map",
  "לפי נתוני המשחק אין כאן בוס, ולכן לא תופעל כאן התראה.":
    "The game data lists no boss here, so no alert will go off here.",
  "ההתראה על הבוס כבויה":
    "The boss alert is off",
  "כך סימנת בכרטיס המפה. סמן שם שוב כדי לקבל התראה.":
    "That is what you chose in the map card. Tick it there again to get an alert.",
  "התמונות כבויות, אין זיהוי בוס":
    "Pictures are off: no boss recognition",
  "הצגת התמונות כבויה":
    "Pictures are switched off",
  "הבוס מזוהה לפי התמונה שלו. הפעל את התמונות בהגדרות התצוגה.":
    "The boss is recognised by its picture. Switch pictures on in the display settings.",
  "אין תמונה של הבוס":
    "No picture of the boss",
  "בלי תמונה אי אפשר לאמת אותו. אפשר להפעיל התראה לפי גודל בכרטיס הגלאי.":
    "Without a picture it cannot be verified. You can switch on the alert by size in the detector's card.",
  "אין על מה להתריע":
    "Nothing to alert about",
  "הבוס הופיע!":
    "The boss appeared!",
  "מזהה את המפה":
    "Recognising the map",
  "שמירה על המפה":
    "Watching the map",
  "הבוס מזוהה לפי התמונה שלו. מפלצות רגילות לא מפעילות התראה.":
    "The boss is recognised by its picture. Regular monsters do not set off an alert.",
  "עד שהלימוד מסתיים לא נספר דבר לפי גודל.":
    "Nothing is counted by size until learning is done.",
  "מחכה לזיהוי המפה":
    "Waiting for the map to be recognised",
  "הבוס שמחפשים נקבע לפי המפה.":
    "The boss to look for depends on the map.",
  "התמונות נטענות מ-maplestory.io.":
    "The pictures are loaded from maplestory.io.",
  "שומר לפי גודל":
    "Watching by size",
  "מחפש את \u2066{0}\u2069 לפי התמונה שלו. מפלצות רגילות לא מפעילות התראה.":
    "Looking for \u2066{0}\u2069 by its picture. Regular monsters do not set off an alert.",
  "מפלצות רגילות לא מפעילות התראה.":
    "Regular monsters do not set off an alert.",
  "בחר אותה ידנית: בלי מפה אין בוס לחפש.":
    "Pick it by hand: without a map there is no boss to look for.",
  "אין בוס קבוע במפה הזאת לפי נתוני המשחק. לפי גודל, כל מה שגדול מהרגיל ב-{0}% ומעלה ייספר.":
    "The game data lists no regular boss on this map. By size, anything bigger than regular by {0}% or more is counted.",
  "אין בוס קבוע במפה הזאת לפי נתוני המשחק, ולכן לא תופעל כאן התראה.":
    "The game data lists no regular boss on this map, so no alert will go off here.",
  "ההתראה עליו כבויה לפי בחירתך: הופעתו לא תפעיל התראה":
    "Its alert is off by your choice: it will not set off an alert when it shows up",
  "ההתראה מופעלת כשהוא מזוהה על המסך לפי התמונה שלו":
    "The alert goes off when it is recognised on screen by its picture",
  "אין לו תמונה במאגר: ייספר לפי גודל בלבד":
    "It has no picture in the data: it is counted by size alone",
  "אין לו תמונה במאגר, ולכן אי אפשר לאמת אותו. אפשר להפעיל התראה לפי גודל בכרטיס הגלאי":
    "It has no picture in the data, so it cannot be verified. You can switch on the alert by size in the detector's card",
  "אין במפה מפלצות רגילות, לכן לפי הגודל בלבד הוא לא ייספר":
    "The map has no regular monsters, so by size alone it will not be counted",
  "לפי גודל: גדול מהרגילות ב-{0}% לפחות, מעל הסף של {1}%":
    "By size: at least {0}% bigger than the regular ones, over the {1}% threshold",
  "לפי גודל: גדול מהרגילות רק ב-{0}%, מתחת לסף של {1}%":
    "By size: only {0}% bigger than the regular ones, under the {1}% threshold",
  "להתריע כשהוא מופיע":
    "Alert when it appears",
  "לפי גודל נספר מכאן (\u2066+{0}%\u2069)":
    "By size, counted from here (\u2066+{0}%\u2069)",
  "המפלצות של המפה ביחס הגודל האמיתי ביניהן. לפי גודל, מה שעובר את הקו העליון ברוחב ובגובה נספר.":
    "The map's monsters at their true size relative to each other. By size, whatever passes the top line in width and in height is counted.",
  "המפלצות של המפה ביחס הגודל האמיתי ביניהן.":
    "The map's monsters at their true size relative to each other.",
  "בוס, ההתראה עליו כבויה":
    "boss, its alert is off",
  "🚨 {boss} הופיע ב-{map}!":
    "🚨 {boss} appeared in {map}!",
  "משהו גדול":
    "Something big",
  "הבוס הופיע! ({0} פעמים)":
    "The boss appeared! ({0} times)",
  "אומת לפי התמונה":
    "Verified by its picture",
  "אף מפלצת לא זוהתה לפי תמונה":
    "No monster recognised by picture",
  "אף מפלצת לא זוהתה כאן לפי תמונה. אם יש מפלצות על המסך, שתף את חלון המשחק עצמו, בגודלו המקורי, או כוון את תיקון ההגדלה בכיוונון העדין.":
    "No monster was recognised here by its picture. If there are monsters on screen, share the game window itself, at its original size, or set the zoom fix under Fine tuning.",
  "אם יש מפלצות על המסך, שתף את חלון המשחק עצמו, בגודלו המקורי.":
    "If there are monsters on screen, share the game window itself, at its original size.",
  "ערוץ":
    "Channel",
  "הבוס כאן!":
    "The boss is here!",
  "הבוס כבר לא כאן":
    "The boss is gone",
  "הבוס לא נראה כרגע":
    "Boss out of sight",
  "הגלאי לא פועל":
    "The detector is off",
  "הגלאי פועל {0}":
    "Running for {0}",
  "זמן ריצה":
    "Run time",
  "הבוס האחרון כאן נעלם לפני {0}":
    "The last boss here was gone {0} ago",
  "חיים מלאים: {0}. עוד לא נקרא נזק.":
    "Full HP: {0}. No damage read yet.",
  "עוד לא נקרא נזק.":
    "No damage read yet.",
  "נשארו {0} · {1} מתוך {2}":
    "{0} left · {1} of {2}",
  "נשארו {0}":
    "{0} left",
  "נשארו לכל היותר {0} · {1} מתוך {2}":
    "At most {0} left · {1} of {2}",
  "ירד נזק של {0} ({1})":
    "Damage done: {0} ({1})",
  "נקרא נזק של {0} לפחות ({1})":
    "Damage read: at least {0} ({1})",
  "החלק שלך יוצג אחרי שתפגע בבוס עם מיומנות שצורכת MP.":
    "Your share shows once you hit the boss with a skill that uses MP.",
  "אתה בערך {0} · אחרים {1} (מהנזק שנקרא)":
    "You about {0} · others {1} (of the damage read)",
  "חלון הבוס":
    "Boss window",
  "החלון לא נפתח: {0}":
    "The window did not open: {0}",
  "למחוק את כל השורות ביומן הבוסים? אי אפשר לשחזר אותן.":
    "Delete every row of the boss log? They cannot be restored.",
  "סגור את החלון הצף":
    "Close the floating window",
  "חלון צף מעל המשחק אפשרי בדפדפנים Chrome ו-Edge במחשב.":
    "A floating window over the game works in Chrome and Edge on a computer.",
  "גרור את החלון לפינה שלא מסתירה את אזור הציד ואת פס ה-MP. הוא נשאר מעל משחק בחלון, לא מעל מסך מלא בלעדי.":
    "Drag the window to a corner that covers neither the hunting area nor the MP bar. It stays on top of a windowed game, not of exclusive full screen.",
  "פתח אותו לפני שהבוס מגיע: הדפדפן פותח חלון כזה רק בלחיצה שלך. כשהבוס יופיע הוא יהפוך לאדום ויתחיל טיימר.":
    "Open it before the boss comes: the browser opens such a window only when you click. When the boss appears it turns red and starts a timer.",
  "ערוץ {0}":
    "Channel {0}",
  "ערוץ לא צוין":
    "Channel not set",
  "שמירה של {0} בלי בוס":
    "Watched for {0}, no boss",
  "הופיע אחרי {0} של ריצה":
    "Appeared after {0} of running",
  "נראה במשך {0}":
    "Seen for {0}",
  "{0} אחרי הקודם כאן":
    "{0} after the one before it here",
  "נשארו {0} מהחיים כשנראה לאחרונה":
    "{0} of its HP left when last seen",
  "נקרא נזק של {0} לפחות":
    "At least {0} damage read",
  "שלך בערך {0} מהנזק שנקרא":
    "Yours: about {0} of the damage read",
  "שעה":
    "Time",
  "מפה":
    "Map",
  "זמן ריצה עד להופעה":
    "Run time until it appeared",
  "זמן על המסך":
    "Time on screen",
  "חיים מלאים":
    "Full HP",
  "חיים שנשארו":
    "HP left",
  "החלק שלך בנזק שנקרא":
    "Your share of the damage read",
  " שמור את הקלטת הקרב ({0} MB)":
    " Save the recording of the fight ({0} MB)",
  "מקליט את הקרב…":
    "Recording the fight…",
  "ההקלטה לא התחילה: {0}":
    "The recording did not start: {0}",
  "הערוץ מהפעם הקודמת. פתח במשחק את חלון הערוצים כדי לאמת אותו.":
    "The channel from last time. Open the game's channel window to confirm it.",
  "פתח במשחק את חלון הערוצים, והמספר ייקרא לבד.":
    "Open the game's channel window and the number is read by itself.",
  "הופעה של הבוס מאז שהופעל הגלאי":
    "boss appearance since the detector was started",
  "הופעות של הבוס מאז שהופעל הגלאי":
    "boss appearances since the detector was started",
  "{0} כאן עכשיו, {1} בסך הכול":
    "{0} here now, {1} in all",
  "עוד לא הגיע אף אחד":
    "Nobody has come yet",
  "השם לא נקרא":
    "Name not read",
  "כאן עכשיו":
    "Here now",
  "עזב ב-{0}":
    "Left at {0}",
  "הגיע ב-{0} · {1}":
    "Came at {0} · {1}",
};

// ----- Texts of the page's source alone (a text the scripts use too is above) -----
export const PAGE = {
  "עצור את התנועה בציור":
    "Stop the motion in the picture",
  "תן מכה ל-Kettlor":
    "Hit Kettlor",
  "תן מכה ל-Sockula":
    "Hit Sockula",
  "תן מכה ל-Baron Toast":
    "Hit Baron Toast",
  "אווירת משחק: שמיים, עננים ובוסים מצוירים":
    "Game mood: a sky, clouds and drawn bosses",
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
  "נסה במסך הדגמה":
    "Try the demo screen",
  "מקרא המסגרות על התמונה":
    "Key to the frames on the picture",
  "שחקן, לא נספר":
    "A player, not counted",
  "יומן אירועים":
    "Event log",
  "אפס מונים":
    "Reset counters",
  "ייצוא JSON":
    "Export JSON",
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
  "כתובת ה-webhook":
    "Webhook address",
  "נוסח ההודעה":
    "Message text",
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
  "שתף את חלון המשחק, והדף יתריע כשהבוס של המפה מופיע.":
    "Share the game window, and the page will alert you when the map's boss appears.",
  "דבר שזז, לא מזוהה":
    "Something moving, not recognised",
  "מפלצת רגילה, מזוהה לפי תמונה":
    "A regular monster, recognised by its picture",
  "בוס מאומת: מפעיל התראה":
    "A verified boss: sets off the alert",
  "מה קורה בהתראה":
    "What happens on an alert",
  "ברגע שמופעלת התראה נשמר צילום של המסך המשותף, ואחריו צילום נוסף בכל מרווח, עד סוף זמן הפעולה.":
    "The moment an alert goes off a screenshot of the shared screen is saved, then another at every interval, until the running time ends.",
  "לצלם בהתראה":
    "Take screenshots on an alert",
  "כשמופעלת התראה, תישלח הודעה לערוץ. צור webhook בהגדרות הערוץ (Integrations) והדבק כאן את הכתובת. היא נשמרת רק בדפדפן הזה.":
    "When an alert goes off, a message is sent to the channel. Create a webhook in the channel's settings (Integrations) and paste its address here. It is kept in this browser only.",
  "אפשר להשתמש ב-{boss}, {map}, {name}, {count}, {time}":
    "You can use {boss}, {map}, {name}, {count}, {time}",
  "אפשר לשלב: {boss} (שם הבוס), {map}, {name}, {count}, {time}":
    "You can include: {boss} (the boss's name), {map}, {name}, {count}, {time}",
  "לשלוח הודעה בהתראה":
    "Send a message on an alert",
  "תמונות המפלצות: להציג אותן ולזהות לפיהן את הבוס (נטענות מ-maplestory.io)":
    "Monster pictures: show them and recognise the boss by them (loaded from maplestory.io)",
  "חלון צף מעל המשחק":
    "Floating window over the game",
  "יומן בוסים":
    "Boss log",
  "ייצוא לטבלה":
    "Export table",
  "מחק את יומן הבוסים":
    "Clear the boss log",
  "מחק את היומן":
    "Clear the log",
  "פתח חלון צף מעל המשחק":
    "Open a floating window over the game",
  "עוד לא נרשמו בוסים. כל בוס שיופיע יירשם כאן עם המפה, הערוץ וזמן ההמתנה.":
    "No bosses logged yet. Every boss that appears is logged here with its map, channel and waiting time.",
  "להקליט את הקרב לקובץ וידאו (נשאר במחשב הזה)":
    "Record the fight to a video file (stays on this computer)",
  "עוד לא נרשמו אירועים. התראות, צילומים ומעברי מפה יופיעו כאן.":
    "No events yet. Alerts, screenshots and map changes will appear here.",
  "יומן שחקנים":
    "Players log",
  "שחקן שייכנס לאזור שסימנת יופיע כאן עם השם, שעת ההגעה ושעת העזיבה.":
    "A player who enters the area you marked appears here with their name, when they came and when they left.",
  "השמות נקראים מהמסך במחשב הזה, ונמחקים כשסוגרים את הדף.":
    "Names are read from the screen on this computer, and are deleted when you close the page.",
  "מחק את מי שעזב":
    "Clear those who left",
  "כל הרישומים והפרטים":
    "All records and details",
};

export default { ...SCRIPT, ...PAGE };
