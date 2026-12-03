# TOUCH store listing kit

Ready-to-paste texts and graphics for Google Play (they also work for other stores and press pages). All images in this folder were rendered from the real game.

| Asset | File | Store requirement |
|---|---|---|
| App icon | `icon-512.png` | 512×512 PNG |
| Feature graphic | `feature-graphic-1024x500.jpg` | 1024×500 JPEG/PNG |
| Phone screenshots (English) | `screenshot-en-*.jpg` | 1080×1920, 2–8 images |
| Phone screenshots (Hebrew) | `screenshot-he-*.jpg` | 1080×1920, for the Hebrew listing |
| Privacy policy | https://gilmilberg1.github.io/TOUCH/privacy.html | Public URL |
| Promo video (English) | `promo-en-30s.mp4` | 1080×1920, 30 s, 30 fps, H.264 + AAC (Reels, TikTok, Shorts) |
| Promo video (Arabic captions) | `promo-ar-30s.mp4` | Same video with Arabic captions and end card |

### Promo video

Seven scenes recorded from the real production build, each with a caption. The game itself appears in English in both versions, because the game has no Arabic interface. The Arabic captions were not reviewed by a native speaker; have one check them before publishing. The sound is the game's own card sounds. Music can be added in the posting app.

| Time | Scene | English | Arabic |
|---|---|---|---|
| 0–3 s | The app opens, the lobby comes in | A card race for two | سباق ورق بين لاعبَين |
| 2.7–7.4 s | A new game is dealt | One shared table. Two rivals. | طاولة واحدة. منافسان. |
| 7.4–12.1 s | Turns are played | Every move can open a route for your rival | كل نقلة قد تفتح طريقًا لخصمك |
| 12.1–18.7 s | A missed route, the computer calls TOUCH and proves it | Missed a route? TOUCH! | فاتك طريق؟ TOUCH! |
| 18.7–24.1 s | Settings (Expert), a friend's table, the Daily Deal (1.5× speed) | The computer, a friend, or the Daily Deal | ضد الكمبيوتر، مع صديق، أو تحدّي اليوم |
| 24.1–27.6 s | The last card goes home, the result card | Empty your piles first. Win. | أفرغ أوراقك أولًا وفُز! |
| 27.6–30 s | End card: icon, TOUCH, gilmilberg1.github.io/TOUCH | Free · No ads · Android & Web | مجاني · بلا إعلانات · أندرويد والويب |

To make the video again after design changes, run these from the repository root (it needs ffmpeg, and the first run fetches the Cairo font with `npm pack` into the output folder):

```
npx playwright test -c scripts/promo/promo.config.ts
node scripts/promo/compose.mjs
```

The captions are in `scripts/promo/promo.spec.ts`, and the scene windows and lengths are in `scripts/promo/compose.mjs`.

## English

**App name** (max 30): `TOUCH: Two-Player Card Race`

**Short description** (max 80):
`Race your rival on one shared table. Empty your piles first and call TOUCH!`

**Full description:**

```
TOUCH is a fast, tactical card race for two players on one shared table.

Both players build on the same eight tableau piles and eight foundations. Your goal: be the first to empty your reserve, stock and waste. Every card you play can open a route for your rival, so every move matters.

CATCH YOUR RIVAL
Missed a foundation route? Call TOUCH, prove the shorter route card by card, and take over the turn. A wrong call costs you, so call only when you are sure.

PLAY YOUR WAY
• Against the computer, at four levels from Easy to Expert
• Against a friend in a private online room, with no account needed
• Quick match with another player online
• A new Daily Deal every day, the same deal for everyone, with a day streak and a shared leaderboard

LEARN IN MINUTES
Ten short lessons teach every rule on a real table. You make every move yourself.

MADE TO FEEL GOOD
A polished mahogany card table, brass details, five table colors, quiet table sounds and gentle vibration. Your game is saved automatically, so you can continue anytime.

Free. No ads. No tracking. English and Hebrew.
```

**Category:** Games › Card
**Tags:** card game, solitaire, two player, multiplayer, strategy
**Contains ads:** No
**In-app purchases:** No

## עברית

**שם האפליקציה:** `TOUCH: מרוץ קלפים לשניים`

**תיאור קצר:**
`מרוץ מול היריב על שולחן משותף אחד. רוקנו ראשונים את הערימות וקראו TOUCH!`

**תיאור מלא:**

```
TOUCH הוא מרוץ קלפים מהיר וטקטי לשני שחקנים על שולחן משותף אחד.

שני השחקנים בונים על אותן שמונה ערימות משחק ושמונה ערימות יסוד. המטרה: לרוקן ראשונים את הרזרבה, הקופה וערימת הזריקה. כל קלף ששיחקתם יכול לפתוח מסלול ליריב, ולכן כל מהלך קובע.

תפסו את היריב
היריב פספס מסלול ליסוד? קראו TOUCH, הוכיחו קלף אחר קלף שיש מסלול קצר יותר, וקחו ממנו את התור. קריאה שגויה עולה ביוקר, אז קראו רק כשאתם בטוחים.

שחקו איך שנוח לכם
• מול המחשב, בארבע רמות קושי, מקל ועד מומחה
• מול חבר בחדר פרטי ברשת, בלי חשבון משתמש
• משחק מהיר מול שחקן אחר ברשת
• חלוקה יומית חדשה בכל יום, זהה לכולם, עם רצף ימים וטבלת שיאים משותפת

לומדים בכמה דקות
עשרה שיעורים קצרים מלמדים את כל החוקים על שולחן אמיתי. כל מהלך אתם מבצעים בעצמכם.

נעים לשחק
שולחן קלפים מעץ מהגוני מלוטש, פרטי פליז, חמישה צבעי שולחן, צלילים עדינים ורטט קל. המשחק נשמר אוטומטית ואפשר להמשיך מתי שרוצים.

חינם. בלי פרסומות. בלי מעקב. בעברית ובאנגלית.
```

## Data safety form (Google Play)

Answers that match the current app (see the privacy policy):

- **Does the app collect or share user data?** Collected: *App activity → Other user-generated content*. This is the display name chosen for online rooms. It is used for *App functionality* only, is not shared with third parties, is processed ephemerally on the room server, deleted automatically within about 24 hours, and is optional (needed only for online play and the daily leaderboard). Daily leaderboard results (name, tag, time) are kept for about 30 days.
- **Data encrypted in transit:** Yes (HTTPS only, cleartext disabled).
- **Users can request deletion:** Rooms expire automatically; local data is removed by clearing app data.
- **No** location, contacts, identifiers, advertising ID, analytics, crash reporting or financial data.

## Content rating questionnaire

A card game with no real-money gambling, no simulated gambling (no betting or casino mechanics), no violence, no user-to-user chat (only display names) and no purchases. It should rate **Everyone / PEGI 3**.

## Before submitting to Google Play

1. Create a Google Play developer account (one-time fee) and the app `io.github.gilmilberg1.touch`.
2. Google Play requires an Android App Bundle (`.aab`) for new apps. The release workflow now also attaches a signed `TOUCH.aab` to each Android release, next to the APK. Its first CI run has not been verified yet. If the asset is missing, check that step's log.
3. Use Play App Signing. The existing release key can serve as the upload key, so direct-download APK users and Play users keep the same certificate only if you upload this key as the app signing key. Decide this before the first upload, because it cannot be changed later.
4. Fill in a support email address on the store listing (not included here on purpose).
