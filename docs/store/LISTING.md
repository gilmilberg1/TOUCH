# TOUCH store listing kit

Ready-to-paste texts and graphics for Google Play (they also work for other stores and press pages). All images in this folder were rendered from the real game.

| Asset | File | Store requirement |
|---|---|---|
| App icon | `icon-512.png` | 512×512 PNG |
| Feature graphic | `feature-graphic-1024x500.jpg` | 1024×500 JPEG/PNG |
| Phone screenshots (English) | `screenshot-en-*.jpg`: lobby, Mahogany room game, a second 3D room, event groups, daily rewards, skins | 1080×1920, 2–8 images |
| Phone screenshots (Hebrew) | `screenshot-he-*.jpg` | 1080×1920, for the Hebrew listing |
| Privacy policy | https://touch.gilmilberg1.workers.dev/TOUCH/privacy.html | Public URL |
| Account and data deletion | https://touch.gilmilberg1.workers.dev/TOUCH/delete-account.html | Public URL (Data safety form) |
| Terms of use | https://touch.gilmilberg1.workers.dev/TOUCH/terms.html | Optional |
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
• Quick match with another player online, with a rating and a leaderboard
• Scheduled events: groups, a playoff and a champion's prize, and private tournaments with friends
• A new Daily Deal every day, the same deal for everyone, with a day streak and a shared leaderboard
• Daily rewards and missions, and coins to unlock tables, card backs and more (earned by playing, never sold)

LEARN IN MINUTES
A short guided tutorial shows every rule on the game's own table, one small step at a time. Go back or skip whenever you like.

MADE TO FEEL GOOD
A polished mahogany card table, 3D card rooms, brass details, quiet table sounds and gentle vibration. Your game is saved automatically, and you can keep your progress across devices with Google if you wish.

Free. No ads. No ad tracking. English and Hebrew.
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
• משחק מהיר מול שחקן אחר ברשת, עם דירוג וטבלת שיאים
• אירועים מתוזמנים: בתים, פלייאוף ופרס לאלוף, וטורנירים פרטיים עם חברים
• חלוקה יומית חדשה בכל יום, זהה לכולם, עם רצף ימים וטבלת שיאים משותפת
• פרסים ומשימות יומיות, ומטבעות לפתיחת שולחנות, גבי קלפים ועוד (מרוויחים במשחק, לא קונים)

לומדים בכמה דקות
הדרכה קצרה מראה את כל החוקים על השולחן של המשחק, צעד קטן בכל פעם. אפשר לחזור אחורה או לדלג מתי שרוצים.

נעים לשחק
שולחן קלפים מעץ מהגוני מלוטש, חדרי קלפים בתלת־ממד, פרטי פליז, צלילים עדינים ורטט קל. המשחק נשמר אוטומטית, ואפשר לשמור את ההתקדמות בין מכשירים עם Google, אם רוצים.

חינם. בלי פרסומות. בלי מעקב לפרסום. בעברית ובאנגלית.
```

## Data safety form (Google Play)

Answers that match the app as of 2.0.67 (see the privacy policy). Re-check them whenever data handling changes.

**Overview**
- Does the app collect or share user data? **Yes, collects.** Nothing is **shared** with third parties (hosting providers that process data on our behalf, Render and Turso, do not count as sharing).
- Is all collected data encrypted in transit? **Yes** (HTTPS only, cleartext disabled in the app).
- Can users request deletion? **Yes.** In the app: Settings › Account › Delete my player and data. Web link for the form: https://touch.gilmilberg1.workers.dev/TOUCH/delete-account.html

**Data types collected** (all: purpose *App functionality*; collection *required* only for online features, the game against the computer works without them; *not* processed ephemerally unless noted):

| Play category › type | What it is in TOUCH | Purposes |
|---|---|---|
| Personal info › User IDs | A random player key made on the device (stored only as a hash), and, if the player chooses Save with Google, a one-way hash of the Google account id. No email, name or picture. | App functionality, Account management |
| App activity › Other user-generated content | The display name and tag chosen for online play | App functionality |
| App activity › App interactions | Games played (online results, rating, daily deal result, computer-game difficulty and result), coins and items, invitation links | App functionality, Analytics |
| App info and performance › Crash logs | Error message and code location of unexpected errors, written to the server log only (no player data) | App functionality (fixing problems) |
| App info and performance › Diagnostics | Language, platform and game version sent while the game is open (online player count) | Analytics |

**Not collected:** location, contacts, email, phone, photos, files, calendar, messages, health, financial info, web history, advertising ID or device hardware IDs.

**Other answers**
- Ads: **No**. In-app purchases: **No** (coins are earned only by playing and cannot be bought).
- Account creation: optional (Sign in with Google, only to keep progress across devices). Play asks for the deletion link above.

## Content rating questionnaire

A card game with no real-money gambling, no simulated gambling (no betting, wagering or casino mechanics; coins are earned by playing and only unlock cosmetics), no violence, no user-to-user chat (only display names) and no purchases. Users can interact online only through play. It should rate **Everyone / PEGI 3**.

## Before submitting to Google Play

The owner does these steps; nothing here is bought or submitted automatically.

1. **Developer account.** Create a Google Play developer account (one-time fee, paid by the owner) and the app `io.github.gilmilberg1.touch`. Choose personal or organization; Google verifies identity.
2. **Closed testing first (new personal accounts).** Google requires new personal developer accounts to run a closed test with a minimum number of testers who stay opted in for a minimum number of days before production access is granted (at the time of writing, 12 testers for 14 days; confirm the current numbers in Play Console). Recruit the testers early (Google accounts on Android phones).
3. **The bundle.** Each Android release on GitHub carries a signed `TOUCH.aab` (checked: present on `android-v2.0.124`, about 8 MB). Upload that file.
4. **Play App Signing.** Decide before the first upload, because it cannot be changed later. To keep one certificate for direct APK users and Play users, upload the existing release key as the app signing key; otherwise Play generates its own and the existing key becomes the upload key (direct APK and Play installs then cannot update each other).
5. **Store listing.** Paste the texts above (English and Hebrew), upload the icon, feature graphic and screenshots from this folder, set category Card, and add a support email (not included here on purpose).
6. **Policy forms.** Data safety (above), content rating questionnaire (above), target audience (not designed for children), ads: no, app access: all features available without special access (Google sign-in is optional).
7. **Screenshots.** Rendered from the real game (2.0.68) by `scripts/store/shots.spec.ts`: run `npm run build && npm run rooms:build`, then `npx playwright test -c scripts/store/store.config.ts`. They overwrite the files in this folder.
