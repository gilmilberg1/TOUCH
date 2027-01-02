# Development status

## 2.0.177 — the owner's board, completed (preview only)
- Owner-approved for the preview ("כן, להשלים את הלוח"): the parts 2.0.176 left out of BOARD-SPEC.md.
- Today's numbers compare today until now with the same weekday last week until the same time (new `device_days.at` column). Until last week's rows carry the time, the board compares with the whole day and its label says so.
- Device-error reports are stored (`client_errors`, 30 days): message, place in the code, version, platform, how many times and on how many devices. Devices are counted by a one-way code of the device key with the error and the day, and no name, key or address is kept. The privacy page says so in both languages. On the board, "The game got stuck for N players" appears when one error reaches 3 or more devices in a day. Its sheet shows the details, "Copy for the developer", and Handled, which hides it until the error happens again.
- One reply for the board (`/api/admin/board`) instead of five requests. The launch list is kept in the server's settings, and the owner ticks its steps. Last-seen and "online now" show in the new-players list.
- New event opens at tomorrow 21:00 with 16 players, once, so scheduling takes two taps. The themes are one row of chips, and the name moved into the folded part. Give coins has amount and reason chips, and its button says exactly what happens ("Give 250 coins to Noa#A137"). The lobby message has ready templates (event reminder, new version, free text), each filled in both languages with an end time, with Undo after sending.
- The Lobby page shows a picture of what players see now: the message or maintenance text drops in, and features that are off are dimmed. Maintenance starts with a slider dragged to the end, then one confirmation.
- Lists have their own gliding gold pill. Players shows one list at a time (new, top, blocked). Sheets follow the finger down and close past a point. No plus or X icons remain: the sheet close is a down chevron, and the series Delete is a word.
- Results: unit 418 passed; main e2e 107 passed; rooms e2e 39 passed, 2 skipped (money switch off). New tests cover stored errors (device count, no token kept, Handled coming back), the board reply, same-hour numbers and the launch list. The board e2e covers 3 devices reporting one error, the sheet, dragging it down, and Handled; the maintenance e2e uses the slider. Pictures: owner-board-sheets-he-2.0.177.png and owner-board-pages-he/en-2.0.177.png. Not checked: a real phone (look, flick, drags), error counts from real devices, the same-hour numbers against a real week of data.

## 2.0.176 — the owner's board: five pages (preview only)
- Owner-approved for the preview (BOARD-SPEC.md): #admin now has five pages, Board, Events, Players, Lobby and Data, in place of the seven areas. The lobby's green and gold, the game's bottom bar with a gold pill that widens and glides to the chosen page, pages that come in from their side, a sideways flick between pages, cards that rise, bars that grow and seats that pop; reduced motion turns it off. A computer keeps the side rail. Old addresses (#admin/live, /stats, /feed, /overview) open the page that holds them now.
- Board (new): a medallion with a green, amber or red ring and one sentence (up or not answering, how many things wait, online now; tap for the server, version, storage and the latest activity). "Waits for you" (most urgent first, at most 3, then "and N more"): Turso failing (details, Handled), maintenance on (End, asks first), features off (opens Lobby), an event within 6 hours under half full (Reminder opens the lobby message). Today: came in, new, and new players back the next day, against the same weekday last week, with 14 days of bars. Running now: the next events, the monthly cup, the weekly series. Coins today. Until launch: a short list in the client.
- Events, Players, Lobby, Data: a new summary on top (tonight's event with its seats, Reminder and Manage, the week with Shabbat marked and the last result; new today and online now; what players see now; players a day against the week before), then every existing tool of the admin below it (events, series, cup, live tables; search, lists, player card; message, switches, maintenance; statistics and the activity log). Nothing the admin could do was removed.
- Not done from the spec: device-error reports (needs a server store), the same-hour comparison (the board compares a part of today with a whole day and says so), one combined reply (the board makes five requests), the launch list kept in settings, the new chip-style sheets for a new event, giving coins and the lobby message (the existing forms are used), the lobby picture and the maintenance slider, last-seen in the new-players list, lists' own gliding pill and sheets that follow the finger.
- A fix found on the way: the cards' entrance animation kept a transform, which trapped sheets under the bar; it now fills backwards only.
- Results: unit 416 passed; main e2e 107 passed; rooms e2e 39 passed, 2 skipped (money switch off); the owner tests moved to the new bar, plus a new one (what waits, its button opens the fix, the five pages, an old address). Pictures: owner-board-he/en-2.0.176.png. Not checked: a real phone (look, drags, the flick).

## 2.0.175 — launch fixes 1 and 2 (preview only)
- Owner-approved for the preview: launch-fixes-1 (Android 16 target, Android Back, full account deletion, daily board kept across a restart, privacy and delete pages, text fixes, store listing) and launch-fixes-2 (one money switch, MONEY_OPEN false; the monthly cup leads the Club when no event is set, with a picture of the next event by theme rotation; the cup as a small card under an event and under its results; Champion achievement from the cup; Ace coins shown only to owners; Hebrew time words). Applied with git apply on 2.0.174, unchanged.
- Club at 360 px in Hebrew and English, in a real browser against a local server: no event (cup poster, next-event picture under it), an event scheduled (event poster, small cup card, no picture), right after an event ended by the owner (results poster, small cup card, no picture). No sideways scroll in any. Pictures: club-states-he/en-2.0.175.png, club-next-event-2.0.175.png.
- Results: unit 416 passed; main e2e 107 passed; rooms e2e 38 passed, 2 skipped (the money tests skip themselves while the switch is off); build and rooms build passed. Not checked: the Android compile (the APK workflow runs only on the live branch), any real phone, the daily board after a real restart of the preview server.

## 2.0.174 — tutorial that waits, four handling stages, phone language (preview, then live)
- Owner-approved ("everything to the live site"): the tutorial-pace patch (every explanation stays until a tap on the table or 7.5 s, with a "Tap to continue" tab; four closing stages: tap and place, two quick taps, a quick flick, hint and undo; stage buttons read "Go back" / "Next stage") and the language patch (a first visit opens in Hebrew on a Hebrew phone; a saved choice still wins).
- First real-browser run of both: learning and table specs 98 passed with no changes (the 18-stage walkthrough with real touch included). A 360x800 check: a he-IL browser opens in Hebrew, en-US in English.
- Results: unit 409 passed; main e2e 107 passed; rooms e2e 38 passed; build passed. Not checked: a real phone.

## 2.0.173 — fast drag of the drawn card onto a legal pile (preview)
- Owner-approved: a drawn card let go over a pile where it may go (side, center, the opponent's reserve or waste) is placed there however fast the finger moved. The pile is the one under the finger where it lifts. A quick upward flick that ends anywhere else still throws the card to the waste. In Board, so the game and the tutorial both.
- Tests, real touch (CDP, machine-fast): fast drag to a legal side pile above the stock and to the opponent's reserve place the card (both failed before the fix); a fast drag that ends on a side pile where the card may not go is a flick to the waste; the plain flick tests (quick, and after a rest) and the slow drag to an empty spot pass as before. The 14-stage tutorial walkthrough now drags machine-fast again and passes, stage 10 included.
- Results: unit 399 passed; main e2e 107 passed; rooms e2e 38 passed; build passed.

## 2.0.172 — guided tutorial on the game's table (preview)
- Applied the owner-approved tutorial patch (14 stages on the real Board; replaces the intro round and the lessons; removes the small white flower on the jack of spades in the classic and Ivory decks). The patch's own note lists what changed.
- First run in a real browser. Test fixes only, no change to stages, wording or look: the room-geometry test now measures the game on the player's turn (on the computer's turn its seat line "Playing now · Normal" wraps and moves the table 12 px) and waits for the stage's sentence and a settled table; the walkthrough drags at a finger's pace and rests on the target; the screen-fade test leaves by "Leave the tutorial".
- Results: unit 399 passed; main e2e 104 passed (room geometry 32/32 over 4 repeats, full 14-stage touch walkthrough to a won game passed); rooms e2e 38 passed; build passed.
- Known, not changed: in stage 10 the way from the drawn card to side pile 1 goes straight up, and Board reads a quick upward drag of the drawn card as a throw to the waste ("It still has a place."). A real finger that is fast there hits the same.
- Not checked: a real phone's touch, sound and smoothness.

## 2.0.171 — test steadiness (preview)
- The live push of 2.0.171 deployed to Cloudflare and Render and built the APK; the GitHub Pages job failed twice on timing-dependent tests. Fixed on preview: the app sign-in test now holds the stub answer until the wait line is seen and waits for the reload after Switch (50/50 runs passed); the intro test gives the coach up to 15 s on a deal the computer opens (10/10 passed). No app code changed.

## 2.0.171 — Google sign-in in the app, camera cutout, money items on the website (preview)
- Google sign-in in the Android app: the "Switch to your saved player?" question now shows when the Google account already has a player (before, the app's "Continue with Google" button was drawn instead, so the switch never happened). A "Checking with Google…" wait shows while the server answers. On a new install the browser's answer is no longer lost behind the welcome screen: the welcome screen steps aside and Settings › Account finishes the sign-in.
- Camera cutout (--app-inset-top): the game table in portrait no longer grows taller than the screen (it scrolled and cut the TOUCH and Hint buttons); the Store/Skins top bar sits below the cutout; the app's "Continue with Google" button is a full 48px pill.
- Website store: coin packs, the four suit backs and the suit set are shown with "מחכה לך באפליקציה" and no price or buy button; the Skins line says the same. The app keeps its shekel prices and "Buying opens soon". Night Palace stays hidden.
- Lobby strip: focusing something inside a screen (a tap on the 3D tables ring) could scroll the strip sideways and leave the screen shifted; any sideways scroll of the viewport is now undone at once.
- Tests: new room tests for the app sign-in (exists → Switch → switched, from the lobby and from a fresh install; both fail on 2.0.170) and for the cutout layout; the website money test rewritten. Results: unit 358 passed, main e2e 96 passed, rooms e2e 38 passed.
- Not tested on a real phone: the Android browser hand-back itself, and real cutout sizes (checked with a 34px inset in Chromium).
- Screenshot: docs/screenshots/app-google-web-store-2.0.171.png

## 2.0.170 — buying a 3D table on a phone (preview only)

- **Fixed:** on the owner's Android phone, a tap on a table in the 3D carousel opened its sheet, which closed again at once, so the table could not be bought.
  - Cause: the carousel opened the sheet on `pointerup`. On a touch screen the browser sends its click after that, and the click landed on the sheet's backdrop, which closes it.
  - The tap is now acted on at its click, so the sheet opens after the click. A drag still never opens anything, a tap on a neighbour still only brings it to the middle, and Enter still opens the table.
- The gold price under the table, and the "You own this" / "In use" / "Locked" pill, are now buttons. They open the same sheet as the table, with the same confirmation before any coins are spent, or "Use it" for an owned table. Prices and coins are unchanged.
- Tests:
  - New `room-e2e/tables-touch.spec.ts` on a touch phone, with real touch input through CDP. It taps the middle table at three heights, and the sheet is still open a second later each time. It taps the two neighbours, which only move. It taps the price, buys, confirms, and the table is owned. Finally it taps the state pill, which offers "Use it".
  - The same test with the 2.0.169 carousel code fails at "still open a second later", which is the owner's report.
  - Unit: 358 passed. Main e2e: 96 passed. Rooms e2e: 35 passed.
  - Not yet tried on the owner's phone.

## 2.0.169 — store review part 2: first-win gift, my goal, weekly goal, missions against the computer, Shabbat-safe streaks (preview only)

- **First-win gift:** after the first win that counts toward items (online, or against the computer at Normal or above), the lobby offers one of the five wave backs: Blue silk, Teal stone, Amethyst wave, Mother of pearl, Prismatic light. It opens in an ivory TOUCH pack. "Later" puts it off for this visit only.
  - The server gives it once per player and only from that list (`POST /api/wallet/gift`, `owned.how = 'gift'`). The wallet view says when it is waiting (`gift: true`).
- **My goal:**
  - In the store, an item or set the player can't afford yet (or lacks the wins for) has "Set as my goal".
  - The goal shows as a slim line with a gold bar in three places: on the Play screen (a tap opens it in the store), first on the store's Deals tab, and at the end of every game against the computer or online round, for example "+3 · 147 more coins for Brass arcs".
  - Kept on this device. It disappears once the item is owned.
- **Weekly goal:** 20 coins for playing on 3 days of the week (Sunday to Saturday), and 30 more for 5 days. It sits on the Rewards tab with seven bars and a mark at 3 and 5, and counts in the rewards badge.
  - Any game counts as a day played: online, against the computer (also past the 10 paid games a day), or the daily deal. The server keeps a new `played(digest, day)` table for this.
- **Missions:** "Play a game" and "Win a game" now count games against the computer. A win counts from the Normal level up, as for items. The online-only missions are gone.
- **Shabbat and Yom Tov do not break streaks.** The login calendar (server) and the daily deal streak (device) wait over Shabbat and Yom Tov days without a game instead of starting again. Both use the existing rest calendar (`restDay`, `runReaches` in `src/rest.ts`). A missed weekday still breaks them.
- **Store order:** the Deals tab opens with the player's goal, then the offer of the day, then (in the app only) the money packs, then the sets.
- Tests:
  - Unit: 358 passed. New cases: missions against the computer (including an Easy win that does not count), the weekly goal at 3 and 5 days and its Sunday reset, the login run over Shabbat, the gift given once and only from the list, and the daily streak over Shabbat and over Rosh Hashana 5788 (2 and 3 October 2027).
  - Main e2e: 96 passed.
  - Rooms e2e: 34 passed. The new `room-e2e/drive.spec.ts` covers the gift after a computer win, the missions and weekly goal on the Rewards tab, and My goal in the store, on the Play screen and first in Deals. `match.spec.ts` now dismisses the gift sheet that the first online win opens.
  - Not tried on a real phone. The weekly goal over a real week and a real Shabbat was tested only with a simulated clock.

## 2.0.168 — premium 3D tables carousel and light 3D tables on the sheets (preview only)

- The store's Tables screen follows the owner's approved prototype ("מעולה" on his phone). It has a gold "Premium 3D tables" title, then an endless carousel of the six rooms' tables in real 3D (three.js r150), with no frame around them. The table in focus stands close, and its neighbours stand smaller and further back. Every table turns slowly: a full turn in 15 seconds in focus, 40% of that at the sides, also while swiping. Behind the tables is the focused table's room, softly blurred, cross-fading with the swipe. The backdrops are inline 160 x 74 webp pictures (1.5 to 2.3 KB each), so they are there at the first paint.
- Moving the carousel:
  - One table per swipe, two at most on a hard flick. It is endless both ways and runs right to left in Hebrew.
  - A tap on a neighbour brings it to the middle; a tap on the middle table opens its existing sheet.
  - Arrow keys move it, and Enter opens the table.
  - A vertical drag that starts on the carousel still scrolls the page (touch-action: pan-y). The screen strip no longer takes the swipe.
  - With reduced motion the tables do not turn and do not ease.
- Under the carousel: the table's name, a gold price pill (or "In use" / "You own this"), "Round table" or "Long table" with any condition (wins needed, Champion coins), and six dots. Club and velvet are round; the other four are long.
- "Classic 2D tables" is a small sideways row of the 7 flat tables, each with its picture, name and price or state; a tap opens the same sheet. "Rooms" and "From above" are gone, and Skins uses the same two titles in its existing layout.
- The six rooms' tables on the item sheets (store and Skins) and in the pack opening are now the same light 3D models, turning slowly without end. They replace the 2592 x 1440 turntable picture sheets, which were deleted (about 1.9 MB). The flat tables keep their pictures. Where WebGL is missing, the table's still picture shows instead.
- The club and velvet gallery pictures were rendered again from the 3D model, so they are round (`scripts/store/table3d-still.ts`). The textures and backdrops are cut from the game's rooms by `scripts/store/table3d-textures.py`.
- The 3D code and three.js (about 600 KB, a separate file) load only when the Tables screen or a room table's sheet opens, so the game's first load does not include them. The page has one renderer and one WebGL context, shared by the carousel and the sheets. A sheet over the carousel borrows the canvas, and the carousel keeps a still picture of its last frame meanwhile. The renderer is disposed 3 seconds after the last 3D view closes. Nothing is drawn while the view is off screen or the page is hidden. All tables are uploaded in one hidden frame before the canvas fades in (0.25 s), so nothing compiles in the middle of a swipe.
- Fixed: the royal and midnight tiles had the accessibility label "undefined". They now say how to win them.
- Tests:
  - Unit: 353 passed.
  - Main e2e: 96 passed. The tables test was rewritten for the carousel (keys, drag, endless wrap, tap on a neighbour, opening the sheet 6 times with one canvas, the 2D row, Skins titles). The new `e2e/tables3d.spec.ts` covers a touch swipe in Hebrew, a vertical scroll that starts on the carousel, the fallback without WebGL, and reduced motion. Frame time with the processor slowed 4x in headless Chromium with software GL: median 33 ms.
  - Rooms e2e: 32 passed.
  - Not tried on a real phone. The look was compared with the prototype only in screenshots.

## 2.0.167 — store review, part 1: new prices, sold card faces, wins locks, table shelves (preview only)

- New coin prices from the owner's store review: the five wave backs 120, brass and leather backs 200, rose 400, peacock 500, the jewel backs 900, vault 1200, clockwork and ivory ace 1500. TOUCH buttons from 500 (golden ace, leather) to 2000 (sapphire). Tables: burgundy and slate 150, wood 300, home 900, club 1800, vacation and mahogany 2000, gold vein 3000. Champion items: crown 1, sunburst 1, celestial 2, velvet 2.
- Card faces are now sold: black & gold 1800; marble 2500, prism 3500 and eclipse 4000, which also need 50, 100 and 150 wins. Classic and ivory stay free. There is no grandfathering: once the server confirms the wallet, a face the player does not own goes back to classic.
- Wins: a rated or scheduled-event game won against a person, or a computer game won at Normal or above (45 seconds or longer), counts once. These wins are kept in their own `wins` table, so the daily pay limits do not cap them. Counting starts now; earlier games are not counted.
- The server refuses an item, or a set holding one, until the wins are reached ("Not enough wins yet"). The gold vein table needs 75 wins, and so does the ivory set, which includes that table. The store and Skins show "75 wins · you have 31", and the sheet shows a progress bar with "Play and win".
- For review: the admin player card shows wins and has "Give or take wins…". This writes a `grant` row in the wins table and a line in the log. The lock itself is unchanged for every other player.
- The daily offer is now only something from 300 to 1500 coins (a set by its full price) that needs no wins. It is still 20% off.
- Earnings: an online win pays 8 (was 5), an online loss 2 (was 1). Computer wins pay 2/3/4/6 by level (was 2/4/6/10), and only 10 paid computer games a day count (was 20).
- Night palace money prices: ₪6.90 each for the back, faces and TOUCH button, ₪17.90 for the table, ₪29.90 for the set. Still hidden, and still nothing for sale.
- Tables: the 2D/3D switch is gone from the store and Skins. There is one screen with two shelves, "Rooms" (home, club, vacation, mahogany, gold vein, velvet) and "From above" (emerald, navy, burgundy, slate, wood, royal, midnight). A room tile is a crop of the room picture the game uses; a flat tile is its surface from above with a deal in the player's own cards. A flat table's sheet shows the flat surface and does not turn. Prize tables show how to get them. The in-game "Customize table" menu keeps its 2D/3D categories.
- Not built yet (part 2): the wave-back gift after the first win, "My goal", the weekly goal, daily missions against the computer, the Shabbat-safe streaks, and the app store opening with the goal and the daily offer.
- Tests: unit 353 passed (new: prices, faces, wins-locked items and sets, daily offer limit, wins counted once and beyond the pay limit, owner wins grant). Main e2e 92 passed: the tables test was rewritten for the two shelves, and the daily-offer test moved to a day whose set still fits. Rooms e2e 32 passed, with the wallet test updated for the new prices. Not tried on a real phone.

## 2.0.166 — prices for money items (shown only in the app, not for sale yet)

- The owner's prices, in shekels (`src/ui/money.ts`): coins 500 for ₪4.90, 1,200 for ₪9.90 and 2,600 for ₪19.90; each of the four suit backs ₪4.90, all four ₪14.90. The night palace set (back, faces and TOUCH button ₪4.90 each, table ₪12.90, the set ₪19.90 instead of ₪27.60) is ready but hidden until its art exists.
- Money items show only inside the Android app: in the Store's Deals (Coins, then "Only in the app") and in their own category ("Only in the app" shelf). The website never shows them. To review them on the preview site: https://touch-preview.onrender.com/TOUCH/#money-store, with a dashed note saying it is a review view.
- Nothing can be bought: there is no Google Play account yet, so the button reads "Buying opens soon" and is disabled. Nothing is credited from the client, and the server has no purchase route. The suit backs are no longer sold for Ace coins: the server refuses them as an unknown item, so they cannot be bought for coins of any kind. Players who already own a suit back keep it.
- Fixed before it shipped: an item with no coin price and no achievement counted as free for everyone, which would have given the suit backs to all players. Items sold for money now belong only to players whose wallet lists them.
- Purchases kept apart from earned coins: the ledger already has a `source` column (`play`, `grant`). When Google Play is connected, purchases will be recorded with `source = 'purchase'` and the Google order id as `ref`, so a refund can take back exactly that row. No storage change was needed, and the live database was not touched.
- Unchanged: the Shabbat closing for Israel already covers the store.
- Suggestion, not built: when Google Play is connected, show the price that Google Play gives for the player's country.
- Tests: unit 351 passed (prices, hidden set, suit backs not for coins, shekel format; suit backs owned only by their owners); rooms e2e 32 passed (new `room-e2e/money.spec.ts`: the website shows no money items; inside the app the prices show and the buy button is disabled, with no purchase request sent); main e2e 92 passed. Not run inside the real Android app.
- Screenshot: docs/screenshots/money-store-2.0.166.png (390 wide, the review view: Hebrew on top and English below; the Deals tab, the four suit backs' sheet, and the 1,200 coins sheet).

## 2.0.165 — darker Eclipse and Prism faces

- The owner found the glowing faces too glaring to play with. All 52 Eclipse faces: the center background is near black and the gold frame is unchanged. All 52 Prism faces (red and blue alike): the center background is near black and the crystal frame is slightly dimmer. Pips, ranks and court figures keep their brightness. Made with the owner-approved steps, kept in `scripts/deck/skin-kit/darken.py`.
- Added after looking at all 24 courts: on court cards the figure's silhouette is protected, because the dark navy robe folds (Eclipse K♣ and J♠, Prism Q♠ and J♣) otherwise sank into the black. No mask edges were visible at full size.
- The covered-card strip in a fan (each skin's own stock colour) is now near black to match. Image file names are content-hashed, so players who loaded the old images get the new ones.
- Tests: unit 346 passed; main e2e 91 passed, 1 failed once (the intro round, which uses the regular deck), then passed 3 of 3 on a rerun. Not checked on a phone.
- Screenshot: docs/screenshots/eclipse-prism-darker-2.0.165.png (courts of both skins and Prism pips, before on top and after below).

## 2.0.164 — the name filter no longer joins words

- The owner's report: real names were blocked because the filter joined the words of a name and found a root across the space ("Dani Gal", "Roni Gabay", "Yoni Gershon", "Moni Gabai", "Toni Garcia"), and "Nigeria", "Niger", "Isis", "Dick" and "As" were blocked too; meanwhile "ז.ו.נ.ה", "ז ו נ ה", "s h i t" and "bitchqueen" passed. All confirmed before the fix.
- Now each word is checked on its own and words are never joined. Only a run of single letters separated by dots or spaces is read as one word ("f.u.c.k", "s h i t", "ז.ו.נ.ה"). Roots ("bitch", "fuck", "whore", …) block a single word that contains them. Only letters stretched three or more times are folded, so doubled letters stay and "Niger" no longer reads as a slur. "Dick" and "Isis" are first names and were taken off the list ("dickhead" stays). The game and the server use the same file, so both changed together.
- Unchanged: a player from before the filter whose saved name fails it is still asked once for a new name (the owner hasn't decided on that rule yet).
- Tests: unit 346 passed (new cases: 20 blocked English and Hebrew names, 50 ordinary Israeli and foreign names that must pass, including the reported ones); rooms e2e 30 passed (the rename test now uses "Big Whore" instead of "Big Dick"). Main e2e not rerun: it has no server and no name filter in it.

## 2.0.163 — change your name in Settings, and a basic name filter

- Settings › General › Player name (the row shows name#tag) opens a page with the name step's field and rules. The tag stays. Saving updates this device at once and tells the server (`POST /api/profile`), which keeps it in the owner's player list (devices table) and on the leaderboard (ratings, when the player has rated games). Every later game sends the new name anyway. A Google sign-in that takes over a saved player on another device now restores the newest name that player used (devices table), then their rated name, then the Google first name.
- A basic filter for offensive names in English and Hebrew (`src/nameFilter.ts`), shared by the game and the server. Most words match only as whole words (Hebrew also with a one- or two-letter prefix), so ordinary names that only contain one pass (Cassandra, Dickens, Scunthorpe, כוכב). A few unambiguous roots match anywhere, also through dots and spaces. Letters are folded first: case, accents and niqqud, Hebrew final letters, look-alike digits and symbols, and stretched letters. Message: "That name isn’t right for the table. Please choose another." / "השם הזה לא מתאים לשולחן. בחרו שם אחר." It is a short list, not complete moderation; the owner's rename and block stay the tool for the rest.
- The server applies it wherever it reads a profile (matchmaking, rooms, events, tournaments, the monthly cup, the new profile route) and on the daily board, answering 400 "Choose another name". The 20-character and control-character checks were already there. An owner's forced name still replaces whatever the device sends. An offensive Google first name is not offered (the step asks instead).
- A player from before the filter whose saved name fails it is asked once in the name step (empty field, same tag). Nothing is renamed automatically, but without a new name the server would refuse their online play.
- Tests: unit 346 passed (filter words and look-alikes, ordinary names, server `readProfile`, owner's forced name, Google first name); main e2e 92 passed; rooms e2e 30 passed. New `room-e2e/name.spec.ts`: the step refuses an offensive name in English and Hebrew and accepts an ordinary one; an old offensive profile is asked and keeps its tag; rename in English (blocked name, "Player", folded spaces, tag kept, the server's 200, then the server refusing a blocked and a 21-character name and a matchmaking search with a blocked name) and in Hebrew. Not run here: restoring a renamed name through a real Google sign-in on a second device.
- Screenshot: docs/screenshots/name-rename-filter-2.0.163.png (360×800, Hebrew top, English bottom: the Settings row, editing, a blocked name, saved, and the name step's filter message).

## 2.0.162 — every player chooses a name first

- New name step (`NameGate`), right after the welcome screen (Google or guest) and before any shared link or the lobby. It can't be skipped or closed; the lobby opens only with a valid name (1–20 characters after trimming and folding spaces, not empty and not the placeholder "Player"/"שחקן"). It appears wherever online play is on (the hosted sites and the app), not on a local build without the server.
- After Google the account's first name is filled in as a suggestion with the account's fixed tag (`nameFromAccount` now only suggests); the player keeps or changes it. A Google player who returns on a new device gets their saved name and is not asked. A player from before this change whose name is empty or "Player" is asked once and keeps their tag. An invitation or other shared link asks first and then opens the same link. In the Android app the step waits until Google's answer from the browser has finished in Settings › Account.
- The screen shows how the player will appear at the table (name and tag). Settings has no way to change the name yet, so the screen doesn't promise one.
- Tests: unit 340 passed (new `playerName` tests); main e2e 92 passed; rooms e2e 26 passed. The welcome tests cover guest → name step (empty, spaces, "player", folded spaces), Hebrew, an old "Player" profile keeping its tag, a Google suggestion (seeded, since a real Google answer can't run in tests), and an invitation link opened on a new device. Room tests now give their players a name before the page opens (`room-e2e/names.ts`), since the waiting rooms' name fields no longer appear once a name exists. The Android return path was not run here.
- Screenshot: docs/screenshots/name-step-2.0.162.png (360×800, Hebrew and English: empty, Google suggestion, error).

## Live merge of 2.0.153–2.0.161

- Merged to the live branch at the owner's request (fast-forward to e373b45; the live branch had nothing preview lacked): one Hebrew font and smoother 3D dragging (2.0.153), live updates without a refresh (2.0.154), tutorial step 9 (2.0.155), original card faces on the 3D tables (2.0.156–2.0.157), left side piles fanning out to the left (2.0.158), a scrolled pile returning to its last card (2.0.159) and the slider reaching the first card (2.0.161; 2.0.160's pinned card is removed there).
- Checked after the merge: the Frankfurt room server (Render deploy of e373b45) and the Cloudflare site serve 2.0.161; the GitHub Pages deployment for e373b45 succeeded (the site itself cannot be reached from this environment); release android-v2.0.168 was built from e373b45, and Cloudflare's APK download is byte-identical to it (18,031,434 bytes, under the 25 MiB limit).
- No storage change in the merge (the server only gains the live-updates channel). The room server's start log after the deploy shows ratings in Turso, Google accounts on and 6 events restored, with no errors.

## 2.0.161 A side pile's slider reaches its first card (preview)

- The owner clarified the bug: the last card was fine; the card scrolled TO was cut, so the King of a left pile on the 3D table could not be seen. 2.0.160's pinned last card answered the wrong problem and is removed; the last card behaves as in 2.0.159 again (whole at rest, glides back a moment after letting go).
- Cause: on the 3D tables a pile may reach 20 units past its lane before it scrolls, so the slider's range (the overflow) was about 20 units shorter than the box's real scroll range. On a left pile the slider's far end stopped before the first card, whose visible strip is only about a quarter of a card, so the King's rank stayed hidden. A right pile's first card is at the start of the box, so it showed. The flat table has no extra room and was not affected.
- Fix: the slider spans the box's real scroll range (scrollWidth - clientWidth), so both ends are reachable on both sides; the extra room still only decides whether a pile scrolls at all. A finger still counts as down until it lifts (from 2.0.160), so a browser's pointer cancel does not start the glide back under it.
- Checked by dragging the slider itself to each end on piles of 5, 7, 9 and 13 cards (13 = King to Ace), left and right, 3D and flat, English and Hebrew: the last card is whole at rest and the first card's rank strip is inside the lane at the far end in every case. The same check on 2.0.159's code fails for every left pile on the 3D table and passes for the right piles, matching the recordings.
- Picture (rows: 3D EN, 3D HE, flat EN, flat HE; left pile at rest · slider at the far end, King visible · after letting go): docs/screenshots/pile-far-end-2.0.161.png.
- Checks: tsc clean, unit 337 passed, main e2e 92 passed (the long-pile test now runs on the flat and 3D tables in both languages and checks the first card's rank at the slider's far end), rooms e2e 23 passed.

## 2.0.160 The last card of a side pile is pinned at the outer edge (preview)

- 2.0.159 did not fix the cut last card on the owner's phone. His new recording showed the pile reaching its last card and then jumping back under the finger. No cause was proven; the likely one is a phone browser cancelling the pointer while it pans the slider, which ended the hold early.
- The last card no longer depends on the scroll position: it stays whole and fixed at the outer edge of its lane, on top, and only the covered cards slide under it when the pile is scrolled. A finger counts as down until it lifts (touch end), not until the browser cancels the pointer. A moment after letting go the covered cards still glide back.
- Checked with touch events, including a pointercancel during the drag, on the 3D and flat tables, both sides, English and Hebrew: the last card is whole at rest, half way, at the far end, while the finger stays down, on release and after the return. Dragging the pinned card while the pile is scrolled, and dragging a group of two, both still work.
- Picture (rows: 3D EN, 3D HE, flat EN, flat HE; at rest · half scrolled · fully scrolled · after letting go): docs/screenshots/pile-pinned-2.0.160.png.
- Checks: tsc clean, unit 337 passed, main e2e 92 passed (the long-pile test now checks the last card is whole half way, after a pointercancel, at the far end, on release and after the return), rooms e2e 23 passed.

## 2.0.159 A scrolled side pile returns to its last card (preview)

- Reported from two phone recordings (3D table, English, 720 px): the left and right long piles stood scrolled to their first cards, with the last card cut at the screen edge.
- Reproduced on the 3D and flat tables, with touch, in English and Hebrew. A pile at rest shows its last card whole on both sides: when it grows past its lane, after a computer move, after the double-tap spread closes and in a resumed game. Once the slider was dragged to the other end, the pile stayed there with its last card cut, which matches the recordings.
- Fix: scrolling still uncovers the cards under the last one; 1.2 s after the finger lets go (and no further scrolling), the pile glides back to its last card. A finger still on the pile keeps it where it is.
- Picture (3D English, 3D Hebrew, flat Hebrew; at rest, while dragging both sliders, after letting go): docs/screenshots/pile-return-2.0.159.png.
- Checks: tsc clean, unit 337 passed, main e2e 92 passed (the long pile test now drags each side's slider to its other end and expects the pile back on its last card), rooms e2e 23 passed.

## 2.0.158 Left side piles fan out to the left (preview)

- The side piles on the left half of the screen now fan out to the left, mirroring the right: the last card (the one played on) is at the outer edge and the first card stays by the foundations. The side is measured on screen, so Hebrew and English lay out the same way.
- A pile too long for its lane rests scrolled to its last card on both sides: the left end on the left, the right end on the right. The scroll slider starts at that end, and both work in right-to-left pages.
- On the 3D tables the top card keeps a lone card's place at the outer side and the covered cards reach toward the middle; the light arc is mirrored, so the end cards still turn outward.
- Covered cards on the left show their right strip, so their rank and suit sit at the top right there, on flat and 3D tables.
- Drag, drop, double-tap and card flights read the cards' positions on screen, so they follow the new direction.
- Picture of the real build (flat English, flat Hebrew, 3D English, 3D Hebrew; 720 px wide): docs/screenshots/left-piles-out-2.0.158.png.
- Checks: tsc clean, unit 337 passed, main e2e 92 passed (new: a long pile rests on its last card at the outer edge on both sides, English and Hebrew; the drag and 3D arc tests follow the new direction), rooms e2e 23 passed.

## 2.0.157 Original card faces on the 3D tables (preview)

- The owner chose the original faces (deck/) over the club deck for the 3D tables; they are now the default there. `?faces=club` brings back the club deck and `?faces=mix` the original faces with a bold corner rank, for comparison; `?faces=original` returns to the default.
- Covered cards in a fan keep the existing crisp rank-and-suit strip over their corner, as before 2.0.81.
- Far-pile readability measured at 720 px (360×800, ratio 2) on the Mahogany room: the farthest cards (the partner's piles) are about 78×71 device px. Their corner rank is about 6–7 device px tall (about 3 CSS px), against about 13 px with the club deck, so the corner numbers there are hard to read. The pips and court pictures in the middle of the card stay clear, and so does the card's value on number cards. docs/screenshots/far-cards-original-2.0.157.png (original above, club deck below).
- Checks: tsc clean, unit 337 passed, main e2e 91 passed (the Mahogany faces test now expects the original artwork and the strip index on covered cards).

## 2.0.156 Preview switch for the card faces on the 3D tables (preview)

- For the owner to compare on his own phone; the default does not change. `?faces=original` shows the original faces (deck/) on the 3D tables, `?faces=mix` shows the original faces with a bold rank and suit over each top corner (readable on the far piles), `?faces=club` returns to the club deck. The choice is kept in this browser until changed.
- Captured at 720 px on the Mahogany room: docs/screenshots/face-trial-2.0.156.png (club, original, mix).
- Checks: tsc clean, unit 337 passed, main e2e 90 passed and 1 failed: "a new game deals both sides at once in under a second" measured 1136-1161 ms against 1100 ms. The same test also failed at 1104 ms without this change, so this is the machine's load.

## 2.0.155 Tutorial step 9 clearer on a phone (preview)

- A player on a phone could not tell what step 9/16 ("The reserve plays first") wanted: the lesson card covered the red nine, only the player's own area was lit, and the task also asked for a deliberate wrong move first.
- The nine now lies one row lower (tableau-2), below the card. Both the reserve 8♣ and the 9♦ are lit. One instruction: "גררו את 8♣ מהרזרבה אל 9♦." The body is shorter.
- A tap on the stock is still refused by the table, with the reserve flashing and "יש לשחק מהרזרבה לפני משיכה.". Any other wrong move says "קודם הרזרבה: גררו את 8♣ אל 9♦.", and a Hint button gives the same.
- All 16 steps were checked in Hebrew at 360×800 for a covered or unlit target; only step 9 had one.
- Checks: tsc clean, unit 337 passed, main e2e 91 passed. Screenshot: docs/screenshots/tutorial-step9-2.0.155.png (before, after, wrong move, solved).

## 2.0.154 Live updates without a refresh (preview)

- One live channel per open game (server/live.ts, GET /api/updates with the player's token in the Authorization header; Server-Sent Events read through fetch so the token is never in an address). It only says what changed; each screen reloads that one thing through its usual route.
- Messages: `wallet` to that player after any coin or owned-item change (admin grant, server credit, purchase, sync), which refreshes the coin chip, owned items and today's rewards; `config` to everyone after an admin change (switches, banner, maintenance); `events` after an admin change or a sign-up to an event, the monthly cup or a tournament; `rating` to both players after a rated game; `hello` with the server build when the channel connects, so a game left open checks for a new version (and reloads only outside a game, as before). Shared messages are joined into one per second.
- The game drops the channel after a minute in the background and reloads everything once when it reconnects.
- Measured locally with the built server: an admin grant of 250 coins reached an open lobby 61 ms after it was sent; an admin banner showed 1.3 s after it was saved and disappeared 1.3 s after it was removed (1 s of that is the joining). 200 open channels added about 1 MB of memory and about 10 ms of CPU a minute (170 ms → 180 ms a minute).
- Still loaded on open only: the daily board (results change only when someone finishes the daily) and other players' rows on the leaderboard between your own rated games.
- Checks: tsc clean, unit 337 passed (2 new for the channel), main e2e 91 passed, rooms e2e 23 passed.

## 2.0.153 Player feedback: one Hebrew font, slower table turn, smoother dragging on 3D tables (preview)

- Hebrew text used whatever fallback each phone picked, so serif headings and sans text came out in two different Hebrew families. Heebo (SIL Open Font License, bundled, 11 KB, Hebrew characters only) now backs every font name the styles use (src/ui/fonts.css). Latin text and numbers are unchanged. Screenshot: docs/screenshots/hebrew-font-2.0.153.png.
- The store and Skins table turntable takes 6.5 s instead of 3.6 s, with a sine ease (peak about 87°/s instead of about 200°/s). Tables do not spin anywhere else.
- Dragging on 3D tables: the active name plate's pulsing box-shadow repainted the whole tilted table and its photo on every frame, even at rest. The glow is now a separate layer whose opacity pulses; light graphics and reduced motion hold it still. The carried card also gets its own layer (will-change: transform).
- Measured in headless Chromium at 360×800, CPU slowed 6×, light graphics (which a Redmi 13C picks automatically): full-screen repaints with no finger down 55 in 0.9 s → 0; raster time over a 41-move drag 605 ms → 21 ms; main-thread cost per touch move on photo/club tables 22–27 ms → 9–12 ms (flat table about 9 ms). Not measured on a real phone.
- Checks: tsc clean, unit 335 passed, main e2e 91 passed. Rooms e2e not run (no room or server change).
- Waiting for the owner's choice, not built: error message style, per-reason illegal-move texts, and new Hebrew names.

## Live merge of 2.0.150–2.0.152

- The event coin (2.0.150), the monthly cup (2.0.151) and the Shabbat and Yom Tov screen (2.0.152) were merged to the live branch at the owner's request. Checked after the merge: the Cloudflare site and the Frankfurt room server report 2.0.152; the GitHub Pages and Android workflows for commit 938e882 succeeded, and release android-v2.0.167 holds the new APK.
- Cloudflare's site build ran before that release existed, so its APK download was still android-v2.0.166. This documentation commit makes Cloudflare build again and pick up the new APK; Markdown-only pushes do not start a new Android build.

## 2.0.152 — Shabbat and Yom Tov screen for players in Israel (preview only)

- `src/rest.ts`: Jerusalem times computed locally (no outside service): rest starts at candle lighting (sunset minus 40 minutes on the eve) and ends at havdalah (sun 8.5° below the horizon). Yom Tov days of Israel come from the built-in Hebrew calendar (Rosh Hashana 2 days, Yom Kippur, Sukkot, Shemini Atzeret, Pesach first and seventh days, Shavuot); a holiday next to Shabbat joins into one rest.
- A player counts as in Israel when the device time zone is Asia/Jerusalem. Abroad nothing changes.
- During the rest the whole app shows the rest screen (candles, greeting, countdown ring, begin and end times). An hour before, the lobby shows a line with the times; 30 minutes before, online play closes (find a player, friend tables, events, tournaments, watching); 10 minutes before, a one-time notice explains what happens to the game in play.
- When the rest begins, an unfinished online table is stopped by the new `rest` room operation with no result, no rating and no coins (the server accepts it only from 30 minutes before the rest). A game against the computer is already saved after every move.
- The monthly cup's Shabbat pause now uses the same times instead of the fixed Friday 16:00 to Saturday 20:00.
- Testing on a phone: `?rest=soon` (45 minutes before), `?rest=notice` (9 minutes before), `?rest=now` (2 minutes in); `?rest-zone=israel` forces the Israel check on a device in another zone.
- Verified: unit 335 passed (new tests/rest.test.ts, a room test for the stop, the cup test updated to the real times), main e2e 91 passed, rooms e2e 23 passed. Screenshots at 390×844 in Hebrew, English and a London time zone, plus 320 wide and landscape: no horizontal scroll. Screenshot: docs/screenshots/shabbat-2.0.152.jpg.
- Limits: a phone that is closed when the rest begins cannot stop its online table; that table then runs out on the usual turn clock. Times follow Jerusalem for all of Israel.

## 2.0.151 — Monthly knockout cup (preview)
- New server module (server/monthly.ts, server/monthlyPlan.ts): one cup per month. Registration is open, free and uncapped for the first week (Israel time). Then one knockout: the number of people sets the number of rounds, and empty seats up to the next power of two are filled by bots (human-like names, easy level, never marked as bots to players). The first people are spread across the bracket, so while there are few each meets a bot first.
- One round a day in a 24-hour window. The round clock stops for Shabbat (Friday 16:00 to Saturday 20:00, Israel time), and no Shabbat hours are offered. Players mark the hours they can play (shown in their own time). The first shared hour is proposed and one tap confirms; a bot is free at every hour and accepts at once. The room opens at the agreed time. A player who has not come 10 minutes after the room opens loses; no time agreed by the end of the window: the one who offered more hours goes through (a tie is drawn by lot). A drawn game is replayed at once. Two bots are decided by the server.
- The final is fixed on the last Sunday of the month at 21:00 Israel time. If a bot wins, the prize goes to the person who got furthest. Every person who played gets the event seat coins; the prize winner gets the event champion coins and a Champion coin.
- Client: the lobby coin (2.0.150 art, word MONTHLY) appears when no scheduled event is on. It counts down to the end of registration, then to the player's match (or the end of its window), and shows PLAY when the room is open. The cup screen (#monthly) has registration, the player's match (hour picker by day, shared hours outlined, proposal + Confirm, the set time, Play), the result, and the player's table of 16 (the final table when there are 16 or fewer). After a match, Back returns to the cup screen.
- Admin, Events: a Monthly cup card shows the state, and has Open test cup now (registration for 10 minutes), Next step (closes registration, or ends the current round at once and opens the next; on the final it plays now), and Cancel.
- Verified: tsc clean. Unit 331 passed (8 new: calendar, Shabbat, bracket spread, no-show, hours, no-time rule, owner steps, draw replay, bot champion prize). Main e2e 91 passed. Rooms e2e 23 passed (new: the owner opens a test cup, a player joins from the lobby coin, marks hours against a bot, confirms, sees the set time and the table). Hebrew and English at 390px: no sideways scroll. Screenshot: docs/screenshots/monthly-cup-2.0.151.jpg.
- Not built yet: push or e-mail reminders before a match (there are no notifications in the game; the coin and the screen show the countdown); a Club poster for the cup; per-player time zones beyond the browser's own; spectating cup tables from the cup screen.
- Not verified with real players: a full month end to end and a real no-show (covered by unit tests with a fake clock).

## 2.0.150 — Event coin in the lobby (preview)
- The lobby event medallion is now a brushed gold coin drawn in SVG after the owner's reference image: EVENT engraved along the rim, a raised spade behind a trophy, a dark inset plate with the live countdown and TOURNAMENT, and a glowing ring that shrinks as registration time runs out. About the Daily circle's size (66px; 56px in short landscape). Same coin in the admin event preview.
- The earlier large invitation draft was dropped; tapping the coin opens the event screen (registration there), as before.
- Verified: tsc clean; unit 323 passed; main e2e 91 passed; rooms e2e 22 passed (including the club event and admin bot-seat flows). Screenshot: docs/screenshots/event-coin-2.0.150.jpg (reference left, coin right).
- Limitation: on a short landscape phone the play panel can cover the Daily circle and the coin (unchanged layout).

## Load test up to 500 players (owner's request), before and after the 2.0.149 state fix

- **Where:** a local copy of the room server, not the preview or live server. This sandbox's network blocks the preview host, and loading the live server would hit real players. The server ran pinned to one CPU core with a SQLite file database; the players ran in 3 other processes.
- **Test:** `scripts/load/rooms-load.ts`, human pace of 1–3 s per action, one long poll per player, 60 s measured per stage. The late-game stages first play fast (40 s or 120 s) so games are deep before measuring. The "state" column is the average and largest saved room state at the end of a stage.

| Players | Game stage | Engine | Server CPU (one core) | Action latency p50 / p95 | Saved state avg / max |
| --- | --- | --- | --- | --- | --- |
| 100 | start | 2.0.149 | 6% | 2.8 / 5.5 ms | — |
| 250 | start | 2.0.149 | 12% | 2.3 / 5.8 ms | — |
| 500 | start | 2.0.149 | 19% | 1.7 / 6 ms | — |
| 500 | mid game | before (2.0.148) | 48% | 4.1 / 22 ms | 69 / 154 KB |
| 500 | mid game | 2.0.149 | 35% | 2.8 / 12 ms | 17 / 52 KB |
| 500 | deep game | before (2.0.148) | 79% | 19.8 / 199 ms | 118 / 237 KB |
| 500 | deep game | 2.0.149 | 54% | 4.9 / 24–27 ms | 28–30 / 77–93 KB |

- Memory: the server's peak RSS was 102–162 MB in every stage.
- Single slowest replies of 7–9 s and a few dozen poll timeouts appeared in the deep stages, both before and after the fix. They come from the load generators, not the server. The server's own event-loop delay (`monitorEventLoopDelay`) peaked at 0.36 s, which is the known long single engine action. The three load processes were at full CPU computing the simulated players' moves.
- **Estimate, not measured:**
  - Render's free plan has 0.1 CPU. Scaling the one-core figures down, it would carry roughly 190 players at the start of games, but only about 60–90 players deep into games.
  - 500 simultaneous players in late game need about half a dedicated core.

## 2.0.149: Envelope ends on the open picture; smaller saved game state (preview)

- Envelope (owner's request): the paper tear from 2.0.147 stays. The strip no longer flies off at the end. When the tear completes, the envelope takes the earlier open picture, with the strip hanging at its side, as a tap opens it. Screenshot: docs/screenshots/envelope-tear-open-2.0.149.jpg.
- Saved state size (the growth found by the room load test, see "Room server capacity, measured"):
  - Every recorded action stored a full copy of the board before it.
  - Each repetition key was a full board text.
  - The engine now drops the board copies of actions that no TOUCH call can dispute any more (before the current turn and any open discard window), and repetition keys are short digests.
- Rules and play are unchanged. Measured with the new `scripts/load/state-size.ts` (8 Easy-vs-Easy games, the same seeds before and after; every game ran the same number of actions both times):

  | After | Before | After the fix |
  | --- | --- | --- |
  | 100 actions | 74 KB | 12.5 KB |
  | 300 actions | 218 KB | 42 KB |
  | 500 actions | 368 KB | 64 KB |
  | end of the longest game (613 actions) | 450 KB | 72 KB |

- Repetition counts in games already in progress restart under the new keys (harmless).
- The server load test (`rooms-load.ts`) was not rerun.
- Checked: new unit test `tests/state-size.test.ts`; unit 323 passed; main e2e 91 passed; rooms e2e 22 passed.

## 2.0.148: Owner's rules file and public version (preview)

- New TOUCH-RULES.md holds the owner's standing rules (art, release, packs, reports). CLAUDE.md and AGENTS.md point every session to it before any change.
- The public `/api/config` reply now carries the server's `version` (from package.json), so an outside check can read it with no sign-in.
- The Android workflow uploads `version.txt` (the app's package.json version) next to `TOUCH.apk` in each GitHub release. The release tag stays the Android build counter. This takes effect from the next live push, since the workflow runs only on `touch/v2-milestone-1`, so it is not yet verified on a real release.
- Checked: rooms e2e 22 passed, including a new assertion that `/api/config` reports the package version; unit 322 passed. The workflow YAML parses.

## 2.0.147 — The envelope tears like paper (preview)

- The swipe no longer reveals the open picture through a mask. The sealed envelope is cut along a fixed jagged line under its crimped top. The torn part of the strip is its own piece: it lifts away hinged at the finger, with a shadow under it, while the rest of the strip stays on. A paper-white edge with a gold glow runs along the cut. When the tear completes, the strip flies off turning and fades, and the envelope stays torn while the prizes rise (no switch to the open pictures).
- The tear runs between the envelope's sides, in either direction. The dashed gold hint line moved to the cut (14.8%). A tap still opens with the opening pictures; the gift box hold and the vibrations are unchanged.
- Checked: swipe captures at phone size (390×844) in both directions, frame by frame, and a zoom of the jagged edges; screenshot docs/screenshots/envelope-peel-2.0.147.jpg. Unit 322 passed; main e2e 91 passed. Rooms suite not rerun (no server change).

## 2.0.146 (preview only)
- The envelope tear follows the finger continuously. The open picture shows through a soft-edged mask that reaches exactly as far across the envelope as the finger has gone, while the sealed picture gives way under it only in the top strip; a small light sits at the tearing point. Letting go part way runs the tear to the end in a fifth of a second. The stepped pictures are no longer used for the swipe.
- Where to tear is marked: a dashed gold line under the crimped top with a small notch where it starts and a glint running along it; it fades as the tear begins.
- The gift box hold is unchanged (the owner approved it). A tap still opens every pack; vibrations as in 2.0.145.
- Verified in a built preview: captures at five points of a swipe show a continuous tear with nothing showing through; the swipe opened the envelope. Unit 322 passed; main e2e 91 passed. Captures in docs/screenshots/envelope-tear-2.0.146.jpg.

## 2.0.145 (preview only)
- Pack gestures. The envelope tears as the finger swipes across its top: a quarter of the way shows the small tear, about half the wider tear, and most of the way opens it; letting go part way finishes the tear. The gift box is pressed and held: it shakes harder and the light at its seam grows for a second, and it opens on release (after at least 0.35 s). The championship box keeps a tap. A plain tap still opens every pack, and the hint under each says which gesture it takes.
- Short vibrations where the device allows and vibration is on: one per stretch of the tear, pulses that grow during the hold, and the existing opening vibration.
- Verified in a built preview with a stubbed vibration: the swipe stepped through the envelope pictures and opened it, the hold shook the box and opened it on release, a tap still opened the box; vibrations recorded at each stage. Unit 322 passed; main e2e 91 passed; rooms 22 passed. Frames in docs/screenshots/pack-gestures-2.0.145.jpg.

## 2.0.144 (preview only)
- A copy kept open for days (a home-screen shortcut, an old tab) loads the newest version by itself. When the game opens or comes back to the screen, it asks for the page past every cache and compares the main script it names with the running one; a newer build reloads the page. It never reloads during a game, an online room, a watched room or a pack opening; it waits for the lobby. One reload per new build, so a stale cache cannot cause a loop. Off in development and when the page is read from local files.
- Copies older than this version do not have the check, so they still need one manual reopen.
- Verified: in a built preview a page left open moved from one build to the next on coming back to the screen, and did not reload again; unit 322 passed; main e2e 90 passed and 1 failed (the reload test), which passed on rerun.

## 2.0.143
- The Cloudflare deploy failed because the Android APK (25.5 MiB) was over Cloudflare's 25 MiB asset limit. With the owner's approval the heaviest pictures are now WebP: the splash (web and Android), and the five daily streak card pictures. About 9.6 MB of PNG became about 1.2 MB of WebP; the mean colour difference is 1–5 of 255 and the transparency is unchanged.
- An estimate of the APK's contents (the web build and the Android pictures, zipped) went from about 26.9 MB to about 18.1 MB. The APK itself was not built here (no Android SDK).
- Verified: unit 322 passed; main e2e 91 passed.

## 2.0.142 (preview only)
- The TOUCH envelope, from the owner's four pictures (sealed, small tear, wider tear, open), cut to one rectangle so it never moves. It opens for the daily coins, for single items up to 350 coins (`ENVELOPE_MAX`), and for the gifts of the easy achievements: First win, Sharp eye (first correct TOUCH call), Three-day streak, Ten wins and Across the table (first online win).
- Its light rises from the tear and is gentler than the boxes': about half as bright, a suit every 480 ms instead of 250, smaller suits and fewer motes. Gold suits with the rare red or black suit; no crown.
- The gift box and the championship box are unchanged. Those easy achievements no longer show the card back reveal; the other achievements still do.
- Preview site only: `#envelope` (a 300-coin card back) and `#envelope-coins` (the daily coins) open a look-only envelope.
- Verified: unit 322 passed; main e2e 90 passed and 1 failed (the win test, now kept the first win's envelope before the card back reveals), which passed after the update together with the boutique tests (6 passed); rooms 20 passed and 2 failed (a 300-coin back and the first online win now come in the envelope), both passed after updating. Frames in docs/screenshots/envelope-2.0.142.jpg.

## 2.0.141 (preview only)
- The gold crown flies only in the championship box; the gift box keeps the four gold suits.
- Now and then (about one suit in twelve) a suit flies in its own colour: a red heart or diamond, a black spade or club, each with a thin gold rim.
- The Champion coin in the box is larger and keeps turning slowly after it rises (no turning with reduced motion).
- Preview site only: `#champion-box` on touch-preview.onrender.com opens a look-only championship box holding one Champion coin. It grants nothing; the live host never opens it.
- Verified: unit 321 passed; main e2e 90 passed and 1 failed (computer proof review), which passed on rerun together with the boutique pack tests (6 passed). Frames captured of the coin-only championship box and the gift box; red suits seen in both, the crown only in the championship box.

## 2.0.140 — Championship box, crown symbol, Ace and Champion coins back (preview only)

- Championship box: when an official event is won, the server pays the Champion coin again (`EARN.championCoin`, 1) with the 100 coins, and the client opens a box with seal `champion` once per event (remembered on the device; wins older than a week are not celebrated). It uses the owner's four pictures (closed, lid lifted, open, open wide), checked aligned (base and seal on the same pixels) and cut to one rectangle, with the same opening, light and prizes as the gift box; its prizes are the coins and the Champion coin, title "Tournament champion!".
- A gold crown (three points ending in round jewels, no cross) now flies out with the four suits, in both boxes.
- Ace and Champion coins are back (removed in 2.0.112): the crown TOUCH button and the Royal sunburst and Celestial backs and the Velvet table are bought only with Champion coins (1, 2, 2, 3); the four suit backs only with Ace coins (1 each). The server charges the item's own coin; the one-time exchange to coins is gone. The store shows each price with its coin, files those items on their own shelves, and asks for the right coin; the wallet shows both balances again; the event poster shows the Champion coin prize. Regular coins are unchanged.
- Verified: unit 321 passed (the one-coin test replaced by one for the special coins); main e2e 91 passed (the daily-offer test moved to a date whose offer is still the Sapphire set, because the crown button left the regular pool); rooms e2e 22 passed (the wallet test now expects both balances). Frames at 390x844 on the blue and dark tables: `docs/screenshots/champion-box-2.0.140.jpg`.

## 2.0.139 — Gift box from the owner's pictures (preview only)

- The 3D case is gone (three.js removed). The TOUCH pack now shows the owner's six aligned pictures of the cream leather box, closed to open, stacked in one container cut to the same rectangle, so the box never moves or rescales between them. All six are decoded before the box shows; a tap while they load opens it once ready.
- Closed: the seam glow breathes with round motes along the band. Any tap opens; only the soft "Tap to open" label and "Later" show.
- Opening (about 1 s): a light 0.4 s tremble with a brighter seam, then the pictures step through 20°, 35°, 55°, 70° and open, quick at first and slowing at the end, as clean cuts.
- Light in code (`src/ui/packLight.ts`, 2D canvas): soft champagne beams (drawn small and stretched for soft edges), haze, a bright core in the well's centre and warm light on the velvet. Metallic gold spade, heart, diamond and club rise one every 0.25 s, with round glowing motes on the same paths, in a widening arc, for as long as the screen is open. No crosses or four-point stars.
- Prizes rise from the well one by one and rest above the lid; the end panel keeps "Use set" and "Continue".
- Verified: unit 321 passed; main e2e 91 passed; rooms e2e 22 passed. Frames captured at 390x844 (blue table, English; dark lounge table, Hebrew), 360x640 and 844x390. Side by side with the source pictures, the light reference and the approved preview: `docs/screenshots/gift-box-2.0.139.jpg`.

## 2.0.138 — pack case interior matched to the reference (preview)
- Only the inside changed; the outside of the 3D case is unchanged.
- Darker emerald velvet with a fine pile; the lid quilting is two wide diamonds with a gold stud at each seam crossing; a velvet roll at the hinge.
- The floor has puffy velvet cushions either side of a recessed velvet well; a soft warm glow sits at the bottom of the well and lights the velvet around it.
- Soft golden beams fan up from across the well's mouth; gold spade, heart, diamond and club (drawn as paths, in turn) drift up slowly with round motes of light; the light stays strong at rest.
- Open view: the lid stands nearly upright and the camera comes closer with a wider lens, so the proportions of lid and base match the reference.
- Verified: unit 321 passed; e2e 91 passed; rooms 22 passed. Frames from the animation compared side by side with the owner's open-case image.

## 2.0.137 — live 3D TOUCH pack case (preview)
- The pack case is now a live 3D model (three.js 0.187, loaded only when a pack opens, about 148 KB gzipped): rounded cream stitched leather, gold band, corner caps, hasp, hinges and a round T/spade seal, an embossed gold spade and TOUCH on the lid, quilted green velvet inside with a square well.
- The lid turns on its hinge, the camera straightens as it opens, and light rays, gold suits and sparks rise from the well as live particles; a gentle trickle continues at the end.
- Weak phones: one procedural model, no model files, shaders compiled asynchronously, pixel ratio capped at 2, idle frames at about 30 per second. Without WebGL the previous pictures remain.
- Coins that arrive in a TOUCH pack now flash on the wallet chip once the pack closes.
- Verified: unit 321 passed; e2e 91 passed (one transition test timed out once under load and passed alone); rooms 22 passed. Screenshots at 390x844, 360x640 (Hebrew) and 844x390, plus a recording, compared with the owner's reference images.
- Limitations: headless checks render on the CPU, so real-phone frame rate is not measured here.

## 2.0.136 — TOUCH pack case taken from the owner's reference images (preview)

- The case is no longer drawn in CSS: the closed and open case are cut cleanly out of the owner's two reference images (src/ui/pack/closed.webp, open.webp, 40 and 49 KB) and animated: arrival, tremble with light leaking from the seam, a flash into the open case, light fanning up from the velvet well and gold suits and sparkles rising until the last prize is out.
- The stage keeps the reference screen's proportions (756 x 1080), so the case, prizes and labels sit where the reference puts them; prizes rest above the lid with their name in white and kind under it; the hint sits under the closed case; the dark and gold close sits under the stage (beside it in landscape).
- Checked: unit 321 passed; main e2e 91 passed; rooms e2e 22 passed; side-by-side comparison with both reference images at 390x844 reviewed.
- Limitation: the light rays and suits baked into the open-case image stay after the burst fades; image sharpness is limited by the reference resolution (case about 470-560 px wide).

## 2.0.135 — TOUCH pack opening redone (preview)

- New case after the owner's reference images: rounded cream stitched leather built from 3D facets, gold band and gold seal with a spade and T on the front, embossed gold spade over TOUCH on the lid, gold corner caps, green quilted velvet inside with a deeper square well.
- Closed, the case is seen from above at an angle; it straightens as it opens. Any tap opens it (the "Tap to open" button is gone; Skip and Later stay). Build-up: the case trembles and the seam glows; then the lid bursts open with a short vibration, light fans up out of the well and gold suits and sparkles keep rising until the last prize is out.
- Prizes rise one at a time, turn once and rest above the case with their name and kind under them. A tap during the opening goes to the end.
- Fixed: a bought card back showed the ace of spades (the pack drew a two-sided model inside a filtered parent); the lid plaque showed mirrored text mid-turn. Cards and buttons now show the bought art on both sides.
- End panel is dark and gold with only "Use set" (or "Use now") and "Continue".
- Checked: unit 321 passed; main e2e 91 passed; rooms e2e 22 passed. Screenshots at 390x844, 360x640 (Hebrew) and 844x390 reviewed; one recording made.
- Limitation: the case is CSS 3D; very old phones may show small seams between the round-corner facets.

## Preview 2.0.134 — The gold pill narrows to a circle, done properly

- Owner: without the shrink the move does not look good; the earlier shrink did not work either. Its faults: a scale transform squashed the pill's round ends into flat ovals, and the 90 ms pause before the move felt late.
- Now, in one 380 ms move with the strip, the pill changes its true width (never a scale), so it stays a clean capsule: it narrows to a circle over the first 30 % as it sets off, travels as a circle, and opens into the new tab's pill over the last 40 %; its centre follows the strip's easing exactly (the move is sampled by hand, 25 keyframes). The well and the dome follow. In a finger drag the pill narrows toward a circle as the finger sets off and follows the strip.
- The old tab drops its label as the pill sets off (kept longer, it stayed behind as a dark ghost on the bar); the new tab takes it as the pill opens.
- Checked: 6x-slowed frame capture of a Play → Store move shows capsule, circle, capsule with round ends throughout; unit 321 passed; main e2e 90 passed and 1 failed (the one-minute intro, an intermittent failure: it passed 23 of 24 reruns with this change and 8 of 8 without it, not reproduced since); rooms e2e 22 passed.
- Preview branch only; not live.

## Preview 2.0.133 — The gold pill glides with the strip, keeping its shape

- The pill's quick shrink is gone (owner: it did not work). On a tap it glides with the strip in the same motion and timing (340 ms, the small soft overshoot), keeping its shape and taking the new tab's size on the way; during a finger swipe it follows the strip without shrinking.
- Checked: frame capture shows the pill at full height throughout; touch swipes from every screen still change screen; unit 321 passed, main e2e 91 passed (the mid-way check now asserts the pill keeps its shape while it travels), rooms e2e 22 passed.
- Preview branch only; not live.

## Preview 2.0.132 — Swiping is as easy from every screen

- On a phone, a swipe from any screen but Play needed a hard, very flat stroke: on the screens that scroll, the browser claimed the finger for scrolling at its first move and cancelled the drag. While a finger reads as sideways its moves are now kept from the browser (touchmove prevented), so the strip takes it; a mostly vertical finger still scrolls the page.
- Checked with real touch events on a Pixel 7 emulation: diagonal thumb swipes (90 px across with 35 px down, 70/30, 120/14, 110/50) now change screen from Play, Club, Skins, Progress and Store alike (before, 90/35 worked only from Play); a vertical touch scroll still scrolls Skins (scrollTop 0 → 429) without changing screen. Unit 321 passed, main e2e 91 passed, rooms e2e 22 passed.
- Preview branch only; not live.

## Preview 2.0.131 — The lobby's screens as one sliding strip

- The lobby's screens (Club, Skins, Play, Progress, Store, then Rewards) sit side by side in one strip, in the bar's order (mirrored in Hebrew). Each is built the first time it is needed, or one by one while the phone is idle, and then kept, so a move only slides screens that already exist.
- Changing tab: the gold pill tucks in (90 ms), then the strip and the pill travel together with the same timing (340 ms, a small soft overshoot at the end), and the pill opens on arrival. The bar's columns widen on the same beat. At rest the strip sits on a plain offset, so the pages' full-screen sheets still cover the window.
- A sideways drag on a screen moves the strip with the finger and the pill follows; past 50 px or a quick flick it changes screen, otherwise it settles back; it gives way like a rubber band at the ends. Vertical scrolling, fields and sideways-scrolling rows keep their own gestures.
- Leaving Skins or the Store closes their sheets (the screens stay built). The 2.0.130 page fade and pill circle are gone. Reduced motion: an instant switch.
- Checked: frame capture at CPU 4x shows the move complete with in-between frames; unit 321 passed, main e2e 91 passed (the pill test rewritten for the strip and a drag; locators of shared page classes scoped to the current screen), rooms e2e 22 passed.
- Preview branch only; not live.

## Preview 2.0.130 — Light tab moves and a smooth gold pill

- The gold pill's move between tabs (shrink to a circle, glide, open) now runs as transform and opacity animations on the graphics chip, with a true circle (`.nav-bead`) for the glide. The bar takes its new layout at once; the chosen tab's face gets its final width immediately, so the pill lands on the size it keeps.
- Pages change with a short fade (0.25 s) and a 14 px shift in the direction of travel; the view-transition snapshot, the dimming filter and the staggered rise-in are gone. Reduced motion: a plain quick fade.
- The new page is rendered as a deferred value, so the bar's move starts before a heavy page (Skins, Store) is built.
- Checked: recording at CPU 4x shows intermediate pill frames throughout the glide (before: about 0.6 s stall, then a jump). Unit 321 passed, main e2e 91 passed, rooms e2e 22 passed.
- Preview branch only; not live.

## Preview 2.0.129 — Elegant moves between the lobby's tabs

- Choosing a tab in the bottom bar (or going back) slides the new screen in from the side of its tab, about a third of a second, while the old screen recedes and dims under it (view transitions, moveTab() in transition.ts). The top bar and the bottom bar stay in place, so the gold pill glides ahead of the screen. The new screen's title and items then rise in one after another. Browsers without view transitions slide the new screen in alone; with reduced motion it only fades. No new assets.
- Verified locally: 321 unit tests, 91 main and 22 rooms browser tests passed (the pill test samples its circle a little later, as the screen's slide starts a frame after the tap). Frames checked in English and Hebrew at 390×844. No physical device test.

## Preview 2.0.128 — Item models, a half sheet with swipe, and Try it on

- An item opens in a half-height sheet over the dimmed store or Skins page (ModelSheet.tsx). Arrows, arrow keys and a horizontal swipe move to the next or previous item of the same category without closing it. No close cross: Escape, a tap outside or the text buttons close it.
- Each item moves for two to three seconds, then rests; a tap plays it again (ItemModel.tsx). A card back or face is dealt as a real card whose other side is the player's own (new back with the current faces, or new faces with the current back), and a tap turns it over. A TOUCH button spins onto the felt like a coin. A table turns once in place on a 30-frame sprite sheet. A set shows its pieces side by side.
- scripts/store/render-tables.py --turntable renders the turns for all 13 tables (the six rooms and seven felt and wood tables) into src/ui/turntables/ (4.2 MB in all, each sheet loaded only when its table is shown).
- "Try it on" shows the player's own game table with the item in place for five seconds, with a gold countdown; a tap or Escape returns to the sheet.
- The TOUCH pack uses the same models: each prize turns as it rises out of the case, and the burst lasts until the slowest one rests. If the burst is skipped, the prizes move on the last screen.
- Verified locally: 321 unit tests, 91 main and 22 rooms browser tests passed (the store, Skins and pack tests now check the sheet, the swipe, the turning table, Try it on and the pack models). Screenshots checked in Hebrew and English at 390×844 and English landscape at 844×390. No physical device test.

## Preview 2.0.127 — Compact galleries, angled tables and preview coins

- Shop and Skins show three items a row on phones (four from 520px, five in landscape) with a shorter category menu, smaller switches and a lower daily frame. At 360×640: six card backs instead of four, all TOUCH buttons, all six 3D tables in Skins.
- The six 3D table miniatures are new renders in the owner's angled reference style (scripts/store/render-tables.py, Blender's Python module). Each takes its surface, rim colour, inner line and spade badge from its playable room.
- The preview server only (TOUCH_TEST_COINS) tops wallets up to 1,000,000 coins so the owner can buy everything and watch the packs open. Production does not set it.
- Verified locally: 321 unit tests (one new wallet test), 91 main and 22 rooms browser tests passed. Screenshots checked in Hebrew and English at 360 and 390 and in landscape 844×390. No physical device test.

## Compact gallery review

The owner supplied a new visual reference and requested shorter menus and denser browsing across the catalog. Follow PREVIEW_PLAN.md and PREVIEW_PROGRESS.md on preview only.

## Preview 2.0.126 — Frame the daily offer and compact the set gallery

StorePage and boutique.css use a gold daily frame with the actual offer, strike price, time and smaller set cases. Landscape places sets alongside the offer. Widened the English TOUCH buttons tab on narrow phones. Local web and rooms builds, 320 unit tests and 13 browser tests passed. Rebuilt and reran five boutique tests after landscape changes. Verified partial ownership pricing and the six daily artwork variants using a local clock. Reviewed local mobile, landscape and desktop screenshots and a browser recording. No physical device test. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.125 — Restore the traveling lobby selection and slide between categories

Removed the overrides hiding the existing lobby animation. A single moving gold marker tracks the category widths and the 2D and 3D control slides in both directions. Production build and three focused Playwright checks passed. Rechecked direction, resizing, quick reversals and reduced motion with explicit Hebrew and English assertions. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.124 — Use the actual room artwork for all six table silhouettes

Removed the Blender assets and generator. TableMiniature clips seating, surfaces and front trim from each original room. Checked against all six sources and reviewed the 390px grid. Production build and three boutique tests passed. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.123 — Show six sculpted table miniatures in the catalog

Rendered six transparent WebP assets with Blender 4.3 using scripts/store/render-tables.py. TablePicture preserves the real room and sample deal in details. Local build and three boutique browser tests passed including all six assets, swipe and packs. Reviewed the Hebrew mobile grid. See PREVIEW_PROGRESS.md for the handoff.

## Preview review after 2.0.122

The owner requested modeled tables, sliding selections and a stronger daily offer. Follow PREVIEW_PLAN.md and PREVIEW_PROGRESS.md. Work on preview only.

## Preview 2.0.122 — Keep table comparisons inside item details

Skins and StorePage share compact 2D and 3D controls. TableGallery now offers arrows and horizontal swipes in details only. Confirmation locks navigation. Local production and rooms builds, 320 unit tests, six UI tests and four rooms tests passed. Rebuilt and repeated all three boutique tests with filter coverage after adjusting landscape navigation. Reviewed local Chromium screenshots at widths 320, 390, 844 and 1440 in Hebrew and English across the set. No physical device check. Live branches untouched. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.121 — Simplify store and collection browsing and label TOUCH buttons

Both galleries now use pine, unframed artwork, detail actions on tap and localized TOUCH buttons. The Casino design retains its existing item ID. Production and rooms builds, three collection and two wallet tests passed locally. Reviewed corrected contrast and the narrow Hebrew category row. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.120 — Open themed cases and equip confirmed items

TouchPack.tsx animates SetCase, a ribbon, light and staggered purchased items. Wallet records the set theme in the pending pack. Skip, later, reduced motion, individual use and use set covered. Production and rooms builds, 320 unit tests, six focused UI tests and four wallet and daily browser tests passed locally. Checked narrow portrait, landscape and desktop screenshots. After adjusting page widths the production build and all three boutique tests passed again. No physical device test. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.119 — Separate flat tables from perspective rooms

TableGallery.tsx provides 2D and 3D groups, a sample deal, swipes, thumbnails and a full preview. Production and rooms builds, two wallet tests and the new table browsing test passed. Reviewed both modes at 320 and 390. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.118 — Themed sets and daily store display

StorePage.tsx renders the real daily offer and set contents. SetCase.tsx draws the case with a hinged lid and pull tab. Production and rooms builds and both local wallet tests passed. Reviewed mobile 320 and 390. See PREVIEW_PROGRESS.md for the handoff.

## Preview 2.0.117 — Illustrated category tabs and collection try-on

Skins.tsx, StorePage.tsx and boutique.css share illustrated categories. Collection supports filters and preview without equipping. Build, rooms build, 320 unit, 3 collection and 2 wallet browser tests passed. Checked Hebrew 390 and English 320 locally. See PREVIEW_PROGRESS.md for the handoff.

## 2.0.116 — the store and Skins after the owner's mockup

- Store: five fixed tabs (Deals, Backs, Faces, Tables, Chips) with stroke icons and a sliding gold underline; plain deep green behind the store and Skins, no visible scrollbar, room above the bar; tabs fade in.
- Deals: the offer of the day with its countdown and a "See it on the table" button; sets (Hebrew "סט", no longer "מארז") drawn together on a small table, with what they save.
- A category lists what the player can afford first, then the rest in price bands; owned items wait behind "What I have".
- An item or a set opens in a dark sheet from the bottom, large on a table. Without enough coins it shows a progress bar and "Play and earn coins" instead of "X more coins needed"; buying still asks once more.
- Tables are drawn as a small table (wooden rim, felt). The coin balance shows once, in the top bar.
- Skins is the player's collection only: owned items have Choose (or In use); locked ones are dimmed with a lock and an "In the store" link that opens that item in the store; items earned by an achievement name it. The wallet's button now opens the store.
- Verified: unit 320 passed, main e2e 86 passed, rooms e2e 22 passed (the Skins and wallet tests were rewritten for the new screens). Screenshots checked at 390 px in Hebrew and English.

## 2.0.115 — the chosen tab carries the bar's setting

- The dome in the gold line, the recessed well and the gold pill now belong to whichever tab is chosen, not to Play. Choosing a tab shrinks the pill to a circle, glides it there and opens it; the dome and the well follow its centre and width (`src/ui/navPill.ts` sets `--sel-x`, `--sel-w`, `--sel-o` on the bar).
- The chosen column widens (2.3fr) and shows its glyph and word side by side; Play is an ordinary tab when another is chosen.
- The gold glyph gradients were restored after they went missing; the pill also follows the widening column when it returns from Rewards.
- Verified: unit 320 passed, main e2e 86 passed, rooms e2e 22 passed. Screenshots checked at 390 and 320 px in English and Hebrew, in landscape, and mid-glide frames.

## 2.0.114 — Bottom bar icons after the owner's image

- Club, Skins, Progress and Store now use filled gold glyphs with a soft dark edge, after the owner's image: a crown with a diamond and a base bar, two cards with a spade, three bars on a base line, and a briefcase. The current tab's glyph brightens with a soft glow.
- Verified: purely visual (SVG and CSS). Phone screenshots at 390 px (English and Hebrew), 320 px and landscape compared with the image; no horizontal overflow. The full suites were run on 2.0.113.

## 2.0.113 — Bottom bar after the owner's mockup

- The lobby's bottom bar is redrawn after the owner's image: a full-width dark green bar with rounded top corners and a fine gold line that brightens toward the middle, a low dome over Play, a recessed well around a gold PLAY pill (spade and word), and Club, Skins, Progress and Store as gold icons with cream labels underneath. Skins shows two cards with a spade, Progress shows bars with a rising arrow and a star, Store shows a gift box.
- All five tabs keep their place and size; the current tab turns gold. The gliding pill (`navPill.ts`) is removed.
- Verified: `npm test` 320 passed; main e2e 85 passed and 1 failed in the full run (the one-minute intro test, which passed when rerun alone and doesn't touch the bar); room e2e 22 passed. Phone screenshots at 390 px (English and Hebrew), 320 px and landscape, compared side by side with the mockup; no horizontal overflow.

## 2.0.112 — Store, stage 1 (coins only) and the TOUCH pack

- One coin: everything is priced in regular coins, earned by play. Champion and Ace items now have coin prices (Champion crown 1500, Sunburst and Celestial 1600, Velvet 2200, the four suit backs 1200). A wallet that still holds Champion or Ace coins has them exchanged once into coins (750 and 1200 each) on its next sync. Official event winners get coins only; the Champion and Ace balances are gone from the store, the wallet and the event poster.
- Store categories as buttons: Deals | Card backs | Card faces | Tables (2D and 3D) | Chips (TOUCH buttons). Each category lists what can be bought, then what the player owns, marked "You own this". Items earned only by an achievement stay on the Skins screen.
- Deals: the offer of the day (one item or set, the same for everyone, 20% off, changing at midnight Israel time; the regular price is struck through) and four themed sets (card back, table, chip) at 75% of their items. A set counts only the items the player does not own yet; a fully owned set cannot be bought.
- The server checks every purchase: today's price (the same calculation as the client), the price the player saw (409 "The price has changed" if they differ), ownership (409) and coins (402). One ledger row per purchase.
- The TOUCH pack: after the server confirms a purchase or a claimed reward, the screen dims and an ivory card case with gold edges, a laurel wreath, a crown (no cross), a gold TOUCH ribbon and a wax T seal drops in. Seal: gold for a purchase, gold with the date for the offer of the day, ivory for a reward. On a tap or after 3 seconds the seal cracks and the lid lifts in gold light, and the items come out one at a time as cards that turn over (back, faces, table, chip, coins last) with a chime and a short vibration. The end screen lays them in a row with "Use now" and "Continue". Skip at any time; "Later" keeps a pack unopened under the rewards coin (counted in its red dot, opened from the rewards page, several in a row). With reduced motion the pack is meant to open straight to the end screen (not covered by a test).
- Not in this stage: real-money purchases through Google Play Billing, which need a Play Console account, products, a merchant account and a server key. There are no money prices or buttons in the app.
- Verified: `npm test` 320 passed; main e2e 86 passed; room e2e 22 passed (the wallet test buys through the pack and checks the store categories and "You own this"; the rewards test opens the ivory reward pack). Hebrew phone screenshots at 390 px: store, set detail, daily pack, end screen. No horizontal overflow.

## 2.0.111 — Store in the bottom bar, Rewards in the top bar

- The bottom bar's fifth slot is now the Store (a shop-bag icon): an offer of the day (one locked everyday-coin item, the same all day) and one shelf per category (TOUCH buttons, card backs, 2D tables, 3D tables, exclusives) with only what the player does not own yet, cheapest first. A tap opens the same item detail as Skins, where a purchase is confirmed. Coins are still earned by play only; nothing costs money.
- Rewards moved to an engraved coin in the top bar, beside settings, with a red dot while something waits to be claimed. It opens the same Rewards page; no tab is lit there and the gold pill steps aside until a tab is chosen.
- Progress has a new icon (rising level bars), so it no longer looks like an achievement medal.
- Tests updated: the pill test now visits the Store and opens Rewards from the coin; the bar order is Club, Skins, Play, Progress, Store; the store screenshot script opens Rewards from the coin.
- Verified: unit tests 318 passed; main e2e 86 passed; room e2e 22 passed; phone screenshots in English and Hebrew against a local server (docs/screenshots/store-2.0.111-en.png, store-2.0.111-he.png), no horizontal page scroll.
- Not verified: on a real device.

## 2.0.110 — Marble courts coloured by suit

- The owner found the Marble court cards too alike (all gold, beige and near-black). Only their colour changed: the figures' dark robes are now a clear red on hearts and diamonds and a deep navy on spades and clubs, with the art's shading kept. The gold, the marble and the sculpted faces are untouched; the corner indices and the frame are unchanged (no larger index, no outline). The art's painted frame is now cut a little deeper (5%), so its faint edge band is gone.
- Verified: the 12 court images regenerated (docs/screenshots/marble-courts-2.0.110.png); only those 12 files changed. Images and the generator only, so the test suites were not rerun.
- Not verified: on a real device.

## 2.0.109 — Skin faces are decoded ahead of play

- Card faces on a face skin (Ivory, Black & gold, Eclipse, Prism, Marble) appeared late the first time each card turned over: a plain placeholder showing only the rank, then the picture. The app warmed only the classic and club decks after load, so every skin face was fetched and decoded on first reveal. Now the chosen skin's 52 faces are queued first after load (three at a time, low priority), and choosing another skin queues its faces at once.
- Not the phone and not the server: the faces are small WebP files (about 15-35 KB) served by Cloudflare with `cache-control: public, max-age=31536000, immutable` (checked live; cf-cache-status HIT), so the WebView keeps them once fetched.
- Verified: in a browser with the Black & gold skin, 44 of its faces were fetched within 8 s of load on the slower dev server, before any game; unit tests 318 passed; main e2e 86 passed.
- Not verified: on a real device.

## 2.0.108 — Marble card faces

- New face skin "Marble" (שיש) in Skins → Card faces, free like the others: white marble with a gold double frame, charcoal and burgundy suits edged in gold, serif ranks, and the owner's sculpted marble court art for the 12 courts. Each court is cut inside its painted frame, trimmed to the deck's proportions, set at 90% of the card on a marble matched to its own tone, and the deck's frame and indices are drawn over it. Number cards and aces use a generated marble in the same tones.
- `scripts/deck/marble_faces.py <court sheet> <serif bold font>` renders src/ui/deck-marble (52 WebP, about 0.85 MB); the source art and font are not stored in the repository.
- A covered card in a fan shows the marble stock with charcoal or burgundy index, like the other skins (2.0.107).
- Verified: unit tests 318 passed; main e2e 86 passed; screenshot of the deck docs/screenshots/marble-deck-2.0.108.png and of the skin on the table.
- Not verified: on a real device.

## 2.0.107 — Covered cards on face skins are no longer see-through

- On the Ivory, Black & gold, Eclipse and Prism faces, a card covered by the next one in a tableau fan hid its artwork (as on the classic deck) but kept the skin's transparent face, so the table showed through and dark indices nearly vanished. The covered strip now shows the skin's own stock, a thin edge and its corner index in the skin's ink (gold on Black & gold and Eclipse, ivory on Prism, dark on Ivory; red suits in the skin's red).
- New e2e test: a covered card on the Black & gold skin has the skin stock behind it.
- Verified: that test and the existing covered-card test pass (2 passed); screenshot docs/screenshots/covered-card-noir-2.0.107.png. CSS only, so the full suites were not rerun.
- Not verified: on a real device.

## 2.0.106 — New court art on the Black & gold faces

- The 12 Black & gold court cards use the owner's new gold-engraved court illustrations instead of the recoloured classic figures. Only the figure changed: the card's background, frame, corner indices and suit symbols are the existing ones. The art's near-black field is lifted so the figure sits directly on the face, kept at its 2:3 proportions (78% of the card's height) and clear of both index corners.
- `scripts/deck/skin_faces.py` takes the art folder as an optional second argument; the source art is not stored in the repository.
- Verified: the owner approved the 12-card preview (docs/screenshots/noir-courts-2.0.106.png); only the 12 noir court images changed in the regenerated decks, at the deck's 360 x 522 size. Images and the generator only, so the test suites were not rerun.
- Not verified: on a real device.

## 2.0.105 — Clearer court figures on the Black & gold faces

- The Black & gold court cards no longer turn the figures' line work gold (it merged with their yellow fills). The figures keep their own dark line work, their lemon yellow is warmed to the skin's gold, and a thin gold line runs around each figure's silhouette so it stands out from the black.
- Verified: the 12 court images regenerated and compared before/after (docs/screenshots/noir-courts-2.0.105.png, the first card is the old King of Hearts). Images only; no code change, so the test suites were not rerun.
- Not verified: on a real device.

## 2.0.104 — Eclipse and Prism card faces

- Two new card-face skins in Skins → Card faces, owned by everyone for now: Eclipse (midnight cosmos and gold) and Prism (crystal frame, silver and ruby), 52 faces each, WebP 360 x 524 in src/ui/deck-eclipse and src/ui/deck-prism.
- Composed from the owner's skin kit and generated court art (scripts/deck/skin-kit, README there): the kit's exact crops (Eclipse A♠ 7♥, Prism A♠ K♣) kept as drawn; other aces and numbered cards from the kit's plates and pips with standard pip layouts; Eclipse clubs and diamonds and Prism diamonds made from the same materials; all 23 other court cards from the owner's art, set into the deck's plate and frame. Corner indices are one style per deck, measured on the original crops.
- Verified: tsc clean, 318 unit tests passed, 85 main e2e tests passed; in-game screenshots at 390px (docs/screenshots/eclipse-prism-2.0.104.png) and full contact sheets of both decks.
- Not verified: on a real device; rooms e2e not run. Known look differences: the Eclipse King of Clubs and Diamonds art came square, so those figures are a little smaller; the Prism red courts' navy art background shows faintly against the burgundy plate; the original Prism King of Clubs keeps its own larger figure.

## 2.0.103 — Card faces in Skins; court figures on the face skins

- Card faces moved out of Settings into Skins, as their own category next to Card backs (Classic faces, Ivory & gold, Black & gold), all owned by everyone for now.
- Court cards on both face skins are baked into the images: the classic figure alone, its surrounding paper lifted and the cut at its frame faded; on black, the neutral line work turns gold. No frame or light panel behind the figure.
- Courts are rendered with scripts/deck/render_courts.cjs, then scripts/deck/skin_faces.py <folder>.
- Verified: tsc clean, 318 unit tests passed (catalogue test updated for the new category), 85 main e2e tests passed; screenshots docs/screenshots/noir-courts-2.0.103.png and skins-card-faces-2.0.103.png.
- Not verified: on a real device; rooms e2e not run. The classic court art itself is unchanged (it still has its own small decorations).

## 2.0.102 — Ivory and Black card-face skins

- Two new card-face skins, open to everyone for now, chosen in the table settings under "Card faces" (Classic / Ivory / Black); the choice is saved on the device.
- Faces are pre-rendered WebP images (scripts/deck/skin_faces.py), drawn from the approved sketch script: ivory gradient or near-black gradient, double gold inner border, bevelled edge, embossed rank, suit and pips, soft sheen on the black skin. J/Q/K keep the classic court art laid over the centre; no crosses or chess symbols.
- Verified: tsc clean, 318 unit tests passed, 85 main e2e tests passed; in-game screenshot at 390px of both skins (docs/screenshots/face-skins-2.0.102.png).
- Not verified: on a real device; the 3D photo tables with these skins; rooms e2e not run.

## 2.0.101 — Android app ignores the phone's font-size setting

- The owner saw the table jump between two sizes and positions in the Android app only (not in a browser), with the TOUCH button cut off at times. The app's WebView applied the phone's font-size setting to the page (text zoom), so the app's text and footer differed from the browser layout. The WebView now uses text zoom 100% and no page zoom.
- Not verified: the cause could not be reproduced here (in a 360x640/740/800 browser, on the flat and all six 3D tables, the table kept one size and place while the footer changed). The APK was not built or run in this environment; the fix needs the owner's check on the phone after the release build.

## 2.0.100 — leave a computer game in one tap

- An exit button sits beside the table menu at the top of a computer game; it opens the same "Leave the table?" confirmation as the menu's Leave game.
- The phone's back gesture (Android back, browser back) at a computer table opens that confirmation instead of leaving the site; Cancel keeps playing. Not applied to practice games during a player search or to online tables.
- Checks: unit 318/318, main e2e 85/85 (new test covers the button and the back gesture), rooms e2e 22/22 (the first run failed on practice-during-search; fixed by leaving practice out). Screenshot docs/screenshots/leave-button-2.0.100.png. Not checked on a real phone.

## 2.0.99 — table menu fits narrow phones

- The table menu's rows were wider than the panel on a 360px-wide phone (switches and choices cut at the right edge). The menu column no longer grows past the panel, and under 420px the choice buttons (Card marks, Graphics) take their own line under the label.
- Checked at 360x800 (screenshot docs/screenshots/table-menu-360-2.0.99.png): no element past the panel edge. Main e2e 84/84. Not checked on the owner's phone.

## 2.0.98 — "Why?" after a TOUCH ruling

- The engine records why each TOUCH proof was ruled as it was (missed route, route did not reach the center, a shorter route exists, or the original player was already on an equally short route), with the shortest route length it found. Old games without it still load.
- After a ruling, a "Why?" button (vs the computer and online) shows that explanation in English and Hebrew. No appeal button: the owner chose an explanation, since the engine already checks both routes before ruling.
- Checks: unit 318/318 (ruling fields asserted in the challenge tests), main e2e 84/84, rooms e2e 22/22, build OK. Screenshot docs/screenshots/ruling-why-2.0.98.png. Online "Why?" not exercised by an e2e test. Not checked on a real phone.

## 2.0.97 — side pile shown as a hand

- A double tap on a side pile with two or more cards shows its cards large in the middle of the screen, overlapping on one arc like a held hand, so every corner index is readable. It closes on a tap or by itself after 5 seconds; a single tap still selects.
- Checks: the new e2e test (12-card pile at 390x844) passes; screenshot docs/screenshots/pile-peek-2.0.97.png. The full suites were not run for this change, at the owner's request. Not checked on a real phone.

## 2.0.96 — new app icon

- New icon: a gold spade with a serif T on black. Web icon-512, icon-192, apple-touch-icon and store icon rendered from one SVG; favicon is the spade alone so it reads at 16px.
- Android: adaptive icon (background, foreground, monochrome layers, 108dp at each density) plus a legacy ic_launcher fallback; the manifest uses @mipmap/ic_launcher. The old drawable icon is removed.
- Checked: rendered preview (docs/screenshots/app-icon-2.0.96.png). Not checked on a device launcher.

## 2.0.95 — site review fixes

- Find a player: a search clock; after 20 seconds with nobody online, the computer is offered while the search goes on.
- Wallet: the balance never shows below zero; ledger lines for daily login, daily mission and friend invited are named (English and Hebrew).
- Lessons on a short portrait phone: the table shrinks so Discard and Submit proof stay on screen (checked at 360x640: Discard bottom 628px, was 665px). No sideways page scroll.
- Tips: the coached game after the lessons is now only the first game, not the first three; otherwise tips follow Beginner help.
- Texts: the other side is "Opponent" everywhere; Hebrew address made plural in the TOUCH call and win lines; the Hebrew Home link points right.
- Wins vs the computer pay by level: Easy 2, Normal 4, Hard 6, Expert 10 (cap 20 games a day).
- Not done: desktop lobby image zoom and the menu over the table center. Not checked on a real phone.
- Checks: unit 318/318, main e2e 83/83, rooms e2e 22/22, build OK.

## 2.0.94 — The owner's pre-launch reset of all players

- Admin › Players ends with "Reset all players (pre-launch)": after typing RESET, the server deletes every player for good: account links, wallets, items, the coin ledger, ratings and names, invites and referrals, the device list and the daily results. Events, settings, moderation and the usage statistics stay. The feed records it. The server refuses it without RESET and without the admin key.
- A device keeps its own data (its player token, local progress, the welcome screen answer) until that data is cleared on the device; it then starts as a new player.
- Verified: unit 318/318; rooms e2e 22/22 (a new reset-players.spec on the admin server); production build; a screenshot of the card (`docs/screenshots/admin-reset-all-2.0.94.png`).
- Not checked: the reset on the live server (Turso); only the owner runs it.

## 2.0.93 — No light box around Google's button

- The page is a dark color scheme and Google's sign-in button is a light-scheme frame, so on phones the browser painted a light box around the black button. The welcome screen's and Settings › Account's Google buttons now sit in a light-scheme container, which removes it.
- The Android app keeps the original gold pill; only the website shows Google's black button (`docs/screenshots/welcome-web-and-app-2.0.93.png`).
- Verified: unit 318/318; production build; screenshots of the website and of the app (the app's bridge simulated in the browser).
- Not checked: the light box itself, which only shows with Google's real button on a phone (Google's button cannot load in the test browser here).

## 2.0.92 — Google's black button on the welcome screen

- In the browser the welcome screen now uses Google's own black pill (Google Identity Services, theme filled_black, up to 400px wide) instead of the white button inside a gold pill: it suits the dark card and keeps to Google's rules. The Android app keeps the gold pill with the Google G, which opens the browser sign-in.
- Verified: unit 318/318; rooms e2e 21/21; production build; screenshots at 390x844 in English and Hebrew (`docs/screenshots/welcome-gate-2.0.91.png`, replaced).
- Not checked: a real Google sign-in from this screen on a phone.

## 2.0.91 — One-time welcome screen: Google or guest

- A new device sees a welcome screen once, before the lobby (the owner's approved design): the splash table, the TOUCH wordmark and tagline, and a card with "Continue with Google", "Continue as guest", the perks (coins, skins, rating) and a note that sign-in is also in Settings › Account. Either answer closes it for good (`touch-welcome-seen`); a device already saved with Google skips it. It is not shown over a shared link (invitation, watched table, event) or where the server offers no Google sign-in.
- Google's button is drawn by Google (its rules do not allow restyling), inside the gold pill. In the Android app the pill is the game's own button and opens the browser sign-in, as in Settings › Account. A Google account that already has a saved player asks before switching.
- The language picker sits in the top corner; Hebrew is right to left. Landscape puts the wordmark beside the card. Terms of use and Privacy link to the site's pages.
- Settings › Account now says the first name names the player (2.0.90), instead of "no name".
- Verified: unit 318/318; main e2e 83/83; rooms e2e 21/21 (a new welcome.spec: guest to lobby, never again after a reload, Hebrew right to left); production build; screenshots at 390x844 in English and Hebrew and at 844x390 (`docs/screenshots/welcome-gate-2.0.91.png`).
- Not checked: a real Google sign-in from this screen on a phone, and the Android app (the tests cannot reach Google).

## 2.0.90 — Google players are named after their account

- A Google sign-in now reads the account's first name (never the email or picture) and names a player who has no name yet: the first name (up to 20 characters, "Player" when Google gives none) and a four-digit tag drawn from the account id, so the same account has the same tag on every device. The player no longer has to type a name before their first online game.
- A name the player already chose is kept, on the device and in the admin.
- The server also writes that name to the device's row at sign-in (only when the row has no name), so the owner finds the player in the admin before they play.
- Verified: unit 318/318 (a new test for the first name and the stable tag); main e2e 83/83; rooms e2e 19/19; production build.
- Not checked: a real Google sign-in on a phone (the tests use signed test tokens).

## 2.0.89 — Four exclusive suit card backs

- Ruby heart, Silver club, Onyx spade and Emerald diamond: the owner's four images, used as they are. Each is cropped just outside its gold frame and widened to the card field by repeating a plain strip of the cloth on each side, so the suit and the TOUCH lettering keep their shape. Saved as 552x792 WebP, 51–57 KB each.
- Shop exclusives priced at 1 Ace coin each, the coin meant for money and never earned by play. There is no payment flow yet, so today they can only be given through the admin wallet.
- Verified: unit 317/317; main e2e 83/83; production build; a screenshot of the card backs in Skins at 390x844.
- Not checked: a real phone; room e2e.

## 2.0.88 — Four card backs as SVG

- The Royal spade, Clockwork, Vault and Ivory ace backs were raster images. They are now SVG files, traced automatically from the same images (vtracer, default settings, 4 colours of precision 7). The raster files were removed.
- The traced files are large (350–620 KB each) and lose some of the gold gradients. Mean pixel difference against the originals: 5–10 of 255. Not identical to the originals.
- Verified: unit 317/317; main e2e 83/83; production build. Room e2e was not run for this version.
- Not checked: a real phone; how the backs load on a slow connection.

## 2.0.87 — The same footer on every table

- The flat tables had their own footer: a small TOUCH button at the end (portrait), a round 92px one in short landscape, and a right-hand cluster on a desktop. The photographed tables had Hint at the start, a large TOUCH pill in the middle and the rest at the end.
- Now every table, and every game that shows one (computer, online, lessons), uses the photographed tables' footer: Hint, a 58px TOUCH pill centred, then Undo or Discard. A short landscape screen keeps its side column, with the same 138x56 pill on flat tables as on the 3D ones. The pill reaches 7px into the footer's padding, so no table grows taller (the geometry tests check that the page never scrolls).
- The three call marks over the button are smaller: 12x14 instead of 15x17.
- Verified: unit 317/317; main e2e 83/83; rooms e2e 19/19; production build. Screenshots at 360x800, 390x844, 844x390 and 1440x900 on the emerald and Mahogany tables (`docs/screenshots/footer-same-on-every-table-2.0.87.png`).
- Not checked: a real phone; the lessons' footer only through their tests.

## 2.0.86 — Ivory ace card back

- The owner's ivory and gold card back (crown over a gold spade with an "A" and a TOUCH ribbon), cut just outside its outer gold frame and laid over the card field (`src/ui/art/backs/ivoryace.webp`, 368 x 528; the art is about 7% narrower than the field, so it is stretched that much). Sold for 900 coins; Hebrew name "אס השנהב".
- Verified: unit 317/317; main e2e 83/83; production build; the back checked on the stock on the flat and Mahogany tables at 390x844. Rooms e2e not re-run (no server change since 2.0.85, where it passed 19/19).
- Not checked: a real phone.

## 2.0.85 — Casino chip button and three painted card backs

- From the owner's design canvas (designed in another chat; the images were uploaded there):
  - TOUCH button: the casino chip, recoloured from red and ivory to black and white with its gold ring and lettering kept (`src/ui/skins/chip.webp`, 800 coins). The canvas's mahogany and marble buttons were not added, at the owner's request.
  - Card backs: Royal spade (600), Clockwork (700) and Vault (800), cut at the cream border and laid over the card field as images (`src/ui/art/backs/*.webp`, 368 x 528). The peacock feather and stained glass backs were not added.
- Hebrew names added.
- Verified: unit 317/317; main e2e 83/83 (skins test counts the chip); rooms e2e 19/19; production build. Screenshots of each new back on the stock and the plate seal, with the chip as the TOUCH button: `docs/screenshots/chip-and-painted-backs-2.0.85.png`.
- Not checked: a real phone.

## 2.0.84 — New TOUCH buttons, a new free button, five new card backs

- Three TOUCH buttons from the owner's artwork (`src/ui/skins/*.webp`; black backgrounds and red fringe cut away): Black & gold (700 coins), Sapphire (900), Silver medallion (1200).
- New free default button, Club green (`clubgreen`, `src/ui/skins/club.svg`): a slim emerald pill with a gold rim and "♠ TOUCH" in Libre Caslon Text Bold outlines. The id is `clubgreen` because `club` is already the Club room table, and prices and unlocks are looked up by value.
- The golden ace, the old default, is now earned with the "Across the table" achievement (win a round online) or bought for 500 coins. Players who had it without that achievement go back to Club green.
- Five new card backs, drawn in SVG (`src/ui/backs.tsx`): Rose lattice (300), Peacock (500), Sapphire facets (600), Black marble (700), Silver filigree (800). Hebrew names added.
- Prices live in the shared shop catalogue, so the server sells them after its deploy.
- Verified: unit 317/317 (new check that no two cosmetics share a value; the achievement tests cover the new default and the golden ace's unlock); main e2e 83/83 after the skins test was updated (one run failed on the test's own expectation that leather was the last one equipped); rooms e2e 19/19; production build. Screenshots: `docs/screenshots/skins-buttons-backs-2.0.84.png`; the new button checked on the flat, Mahogany portrait and Mahogany landscape tables.
- Not checked: a real phone.

## 2.0.83 (6.1–6.10, 7.1–7.7, 8.1–8.11) Playing table, wallet and settings

- Playing table (section 6):
  - the active seat is brighter and the idle seat's name dimmer; each seat shows a chip with the personal cards left (reserve, stock, waste and the drawn card);
  - the opponent's last move: a 3px ring on the destination and a dashed frame on the source, now on by default for new players;
  - a selected card turns gold and lifts 4px (not the drawn card, which lands selected from its flight);
  - rejected moves show a short note below the foundations for 2.6 s (`src/ui/TableToast.tsx`); a wrong TOUCH call also says how many wrong calls are left, and the TOUCH button's tooltip says it too;
  - a proof frames the felt in gold and labels the row "TOUCH proof";
  - on small screens the covered-card index is larger and bolder; in landscape the pile captions stay on one line;
  - the coach and the note are placed by measuring the foundations (`src/ui/feltSpot.ts`), so they never cover cards, the 3D tables included.
- Wallet (section 7, `src/ui/WalletChip.tsx`): the coin mark at 34x27 without a circle, the balance at 13.4px bold, a 44x44 target, wider header spacing; the balance counts up only on server-confirmed increases with a "+N" glint (reduced motion jumps to the value); long balances shorten to 123K / 1.2M; loading and offline (saved) balances are dimmed and labelled. All three currencies are unchanged.
- Settings (section 8):
  - grouped into Sound & feel, Cards & help, Display, Learn and General;
  - Sound and Vibration are separate switches (`setVibrationEnabled`); an old save without a vibration flag keeps vibration as its sound setting;
  - card marks show a live preview; new Beginner help (coaches any Easy or Normal computer game), Reduce motion and High contrast switches;
  - Learn links to the one-minute round and all lessons; Language, Account and About & privacy (with the version) sit under General;
  - "Reset preferences" asks first and resets only sound, vibration, card marks, layout, motion, contrast, help and pace, never cosmetics, purchases, coins, account, progress, language or difficulty;
  - `src/ui/preferences.ts` reads and migrates saved preferences (malformed switches fall back to defaults); `src/ui/motion.ts` makes every animation respect both the system setting and the new switch.
- Verified:
  - unit tests 317/317 (new `preferences`, `walletChip` tests);
  - main e2e 83/83 (new settings and beginner-help tests; the last-move test now starts with the mark on);
  - rooms e2e 19/19 (new wallet chip test: offline saved state, "1.2M", 44px target, 34x27 mark);
  - production build;
  - screenshots at 360, 390, 844 and 1440 in English and Hebrew, all table skins (`docs/screenshots/table-section6-390.png`, `settings-groups-390-360.png`).
- Not checked: a real phone, real vibration hardware, a live balance from the hosted server.
- Next: section 9, release checks.

## 2.0.82 (5.1–5.8) Coach the first Easy game after the lessons

- "Play a real game" at the end of the lessons or the one-minute intro starts a coached Easy game for players with fewer than three recorded computer games. The saved difficulty preference is not changed; the save carries `learner`/`coaching`, so a resumed game stays Easy and coached, and its header and table notes say Easy.
- `src/ui/Coach.tsx`: one line above the foundations, between the inner tableau lanes, on every layout:
  - before the learner draws: a reminder of the order (foundation first, then the reserve if it fits);
  - after ten still seconds on the learner's turn: "Need a hand?" with "Show me", which uses the existing hint;
  - a rejection explained in plain words (reserve gate, structure, phase, pass, early TOUCH);
  - the computer's TOUCH call explained while its proof runs.
- Reminders and offers fade after ten accepted learner actions; a rejection brings them back a little. "Stop help" ends it at once and is saved. A rematch after this game, and any later game, is ordinary play at the saved difficulty. Daily, online, tournaments and local games never show the coach.
- English and Hebrew; RTL bubble; reduced motion drops the entrance animation.
- Verified:
  - unit tests 312/312 (new `tests/coach.test.ts`);
  - main e2e 81/81 (new coached-game test: reserve-gate explanation, idle offer after 10 s, Show me, Stop help saved, preference stays Hard; the intro test checks the coach after "Play a real game");
  - production build;
  - screenshots at 360x800, 390x844, 844x390 and 1440x900 in English and Hebrew (`docs/screenshots/coach-*.png`).
- Not checked: a real phone; the computer-TOUCH explanation only by the unit test.
- Next: 6.1 active seat visibility.

## 2.0.81 — Club deck: readable cards on the 3D tables

- A player found the far cards on the 3D tables hard to read. The classic deck's corner index is about 13% of the card's height in a thin font and muted colours, so on the far piles (about 40 CSS px wide) it was tiny.
- New club deck (`src/ui/deck-club/`, 52 SVGs, 288 KB), used only while the piles lie on a photographed table in perspective (`table-plane`):
  - large, bold corner indices (Libre Caslon Text Bold outlines, SIL Open Font License 1.1);
  - vivid red and near-black on white card stock;
  - bigger pips in the standard layouts, and a large ace.
  - Court cards keep their classic picture, cut at its frame and set between the indices (`img.court-picture`).
- Generated by `scripts/deck/club_deck.py`, which needs fontTools and the font file; the output is committed.
- `holdClubDeck()` (`src/ui/Card.tsx`) switches the faces while a 3D room is mounted, called from `useTableClass`. Flat tables keep the classic deck. A covered card in a fan no longer needs the overlay index there; the artwork's own index shows in the strip.
- Verified:
  - unit tests 304/304;
  - main e2e 78/78 (the Mahogany faces test now checks the club deck and the court pictures);
  - rooms e2e 18/18;
  - before/after screenshots at 390 px, dpr 3, on Mahogany and Vacation (`docs/screenshots/club-deck-*`).
- Not checked on a real phone.

## 2.0.80 (4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7) Teach the TOUCH proof after the full alarm and let players solve a second case

IntroRound, Board, Tutorial, lessons, language, table.css and table browser test. 26 focused tests, both tutorial paths and production build passed. At 844x390 a panel covered the call button. Reserved footer space and completed the independent proof at all four sizes. The alarm timing and art are unchanged.

## 2.0.79 (3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8) Practice foundation priority before reserve play without giving away the answer

lessons.ts, Tutorial.tsx, language.ts, table.css, lessons tests and table browser test. 26 focused unit cases and the full guided browser flow passed. Production build passed. Checked retry and completion at all four sizes. The six existing engine exercises cover the other moves.

## 2.0.78 (2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7) Spotlight reserve, stock, waste, shared piles and foundations in the guided tour

Lessons, Tutorial, App, learning persistence, translations, table.css and table browser test. 24 focused unit tests, 2 browser tests and production build passed. Captured all six stops at four viewport sizes. Lesson IDs preserve progress as lessons are inserted. Android 2.0.77 passed.

## 2.0.77 (1.2, 1.3, 1.4, 1.5, 1.6) Welcome new players and offer lesson resume in the lobby

App.tsx, language.ts, table.css, e2e/learning.spec.ts and table.spec.ts. 306 unit tests, 4 browser checks and build passed. Checked local production captures at four target sizes. Corrected landscape medal overlap. Local optional APK packaging could not download the file. Android 2.0.76 succeeded.

## 2.0.76 (1.1) Remember the active tutorial lesson and identify first visits

Tutorial.tsx, learning.ts and learning.test.ts. 306 unit tests and two tutorial browser tests passed. Production Cloudflare build passed. Optional APK download in the local packaging step failed. No layout change.

## Release preparation

- Added the English release checklist and handoff in RELEASE_PLAN.md, linked from AGENTS.md. Documentation only.









## 2.0.75 — Rewards is a full tab; the bar's pill moves more slowly

- Rewards was a pop-up sheet (`TodaySheet`) since 2.0.69. It is now a lobby tab like Club, Skins and Progress: the gold pill travels to it, the page has its own title ("Rewards · COME BACK EVERY DAY") and the same ivory card. `src/ui/RewardsPage.tsx` holds the login calendar, missions and the invite link; without a server connection it shows a short note, and the tab is never disabled.
- The pill's move takes about 0.82 s instead of 0.58 s (shrink 200, glide 340, open 280 ms; the tab width eases over 0.28 s).
- Verified: unit tests 304/304; main e2e 78/78 (the pill test now also lands on Rewards); rooms e2e 18/18, including the claim and invite flows on the new page; screenshots of the page and frame captures of the slower move at 390 px. Not checked on a real phone.

## 2.0.74 — The bottom bar's gold pill travels between tabs

- One gold pill (`.nav-pill`) now sits under the tabs instead of each tab painting its own background. On a tap it shrinks to a circle where it stands, glides to the chosen tab and opens there into the pill as that tab widens (about 0.58 s). `src/ui/navPill.ts` (`useNavPill`) draws it every frame from the tabs' live boxes, so it lands exactly while the widths ease; a second tap mid-way continues from where the pill is.
- `aria-current` still changes at once, so the page switches immediately; the look follows a separate `is-lit` class. Reduced motion jumps straight to the tab; resizes re-place the pill.
- Verified: unit tests 304/304; main e2e 78/78, with a new test for the circle mid-way, the double tap and the exact landing; frame captures at 390 px (English, Hebrew) and 320 px. Not checked on a real phone.

## 2.0.73 — The original bottom bar is back, with Rewards and small labels

- The pill bar from before 2.0.69 is restored: the selected tab grows into the gold pill with its label beside the icon.
- Changes on top of it, as asked: order Club · Skins · Play · Progress · Rewards (Play in the centre), a gift-icon Rewards tab that opens today's rewards, and a small label under every unselected icon. The badges on Progress and Rewards stay.
- The lifted Play medallion and the fixed-width slots from 2.0.69 are removed. Under 360 px wide the selected pill keeps its label under the icon so nothing is cut off.
- Verified: unit tests 304/304; main e2e 77/77; bar screenshots at 390 and 320 px in English and Hebrew, no horizontal scroll. Not checked on a real phone.

## 2.0.71 — Daily Streak cards redrawn as SVG artwork

- Each Daily Streak card is now one SVG (`src/ui/StreakCard.tsx`, 100×140 grid) instead of CSS borders: layered metallic gradients lit from the upper left, bronze shading to the lower right, a fine grain, a contact shadow, a raised bevelled outer frame and an engraved inner frame.
- One master corner filigree (scrolls, leaves, a bead) is mirrored into all four corners, cut and lifted for depth; richer on day 7.
- Numerals are Libre Caslon Text Bold glyph outlines (`src/ui/streakDigits.ts`, SIL Open Font License 1.1); the spade is a dedicated SVG path.
- Completed days carry an enamel-pin check medallion; today's card has a lit metal edge and a breathing amber halo; upcoming cards use a dark emerald material without opacity fading.
- Day 7: thick royal frame, a sculpted three-point crown whose band crosses the frame line, an embossed gold 7 and a U-shaped laurel of individually shaded leaves.
- Logic, state and classes are unchanged; `DailyStreak.tsx` only renders `StreakCard` per day.
- Verified: unit tests 304/304; targeted e2e (club, Hebrew, lobby) 7/7; panel checked at 320/360/390/430 px with no horizontal scroll; enlarged side-by-side comparisons against the reference mockup were iterated.
- Not verified: on a real phone. Remaining visible differences from the mockup: the reference's softer painted texture and a stronger glow on today's card.

## 2.0.70 — Daily Streak cards redrawn after the owner's mockup

- Each card now has printed corner filigree in all four corners (brown-gold on the gold cards and the seventh card), an inner fine frame on the emerald and seventh cards, a small italic index on completed days, bold serif numerals and a larger spade.
- The current day is a gold card with a thick bright frame and a stronger glow; completed days have a deeper champagne face and a smaller check badge.
- The seventh card: dark lacquered face, thin glowing gold edge, the crown straddling the top edge, the 7 above a fuller laurel wreath tied with a small ribbon.
- Verified by side-by-side crops against the mockup at 4× zoom; unit 304/304; the Club, Hebrew and lobby e2e tests pass. Not checked on a real phone.

## 2.0.69 — Five-slot navigation, Daily Streak panel and the seven-segment Daily ring

- Bottom navigation: exactly five fixed slots, Club | Skins | Play | Progress | Rewards. Play is the centred, slightly larger gold medallion; every slot shows its label; the selected slot changes colour only (no expanding pill). Rewards (gift icon) opens today's rewards sheet; the floating Rewards button on Play is removed.
- Badges: a champagne-gold count on Progress for achievements earned since the Progress page was last opened (new local key `touch-achievements-seen`), and on Rewards for rewards waiting to be claimed. Hidden at zero.
- Club: the old Daily Deal tile and its dotted circle are replaced by a full-width Daily Streak panel under Events (seven miniature cards: gold with a check for completed days, a glowing gold card for today, emerald for upcoming days, a crowned seventh card with a laurel wreath), with "Day N of 7", current and best streak and the existing Play/Results action. A one-time card-flip reveal plays on the first Club visit after the day is completed.
- Play: the Daily shortcut is a 56 px seven-segment ring (48 px in short landscape and under 360 px width) with a dark emerald centre and a golden spade; segments fill clockwise with a colour transition.
- Both Daily components read the same `streakCycle()` derived from the existing daily record; no rules, rewards or persistence changed.
- Verified: unit 304/304; rooms e2e 18/18; main e2e 76/77 in the full run, the one failure was the Hebrew nav label test expecting the old four labels, updated and passing on rerun. Screenshots compared side by side with the owner's mockup at 390×844, plus 320×640 and 844×390 (no horizontal scroll).
- Deliberate differences from the mockup: the ring fills clockwise as the written spec asks (the mockup fills counter-clockwise); the panel adds a "Streak · Best" line and a Play button because the spec asks for them; the navigation follows the written spec, not the mockup's older bar. Not checked on a real phone; Hebrew wording of the new panel title is new.

## 2.0.68 — Finished events leave the lobby; new store screenshots
- A finished event no longer stays in the lobby medallion: the medallion shows only scheduled and live events. The Club poster shows a finished event, with the champion's name, for 30 minutes after it ended (the server now records `ended` when an event finishes; events that ended before this version are not shown again).
- New store screenshots (English and Hebrew, 1080×1920) rendered from the real game by `scripts/store/shots.spec.ts` with its own config and game server: lobby, Mahogany room game, a second 3D room, event groups with their matches, today's rewards, skins. The old tutorial, result, wood and settings shots were removed. `LISTING.md` updated.
- Verified: unit 304/304 (new: a finished event shows for 30 minutes, then nothing); rooms e2e 18/18; main e2e 77/77; the screenshots were looked at.

## Google Play kit updated (docs only, no version change)
- `docs/store/LISTING.md`: privacy, deletion and terms links on the Cloudflare address; English and Hebrew descriptions now mention ratings, events and tournaments, daily rewards, cosmetics earned by play, 3D rooms and optional Google save.
- Data safety answers rewritten for the current app: user IDs (hashed device key, hashed Google id), display name, app interactions, crash logs (server log only), diagnostics; nothing shared; deletion in the app and on the web page.
- Submission checklist: owner-paid developer account, closed testing for new personal accounts (numbers to confirm in Play Console), the AAB (checked present on `android-v2.0.124`), the Play App Signing decision, listing, policy forms, and a note that the screenshots predate the 3D rooms, events and rewards.

## 2.0.67 — Tables in play survive a server restart
- Decision (owner): stay on Render's free plan for now. Cloudflare's free plan (checked in the official docs source: 100,000 Durable Object requests, 100,000 SQLite rows written and 13,000 GB-s per day, errors until 00:00 UTC when exceeded) would hold roughly 500–1,000 online games a day at the measured ~375 moves per game (`npm run simulate`, 30 hard-vs-hard games), with a hard daily cap. Revisit when the player count grows.
- On SIGTERM/SIGINT the server copies every live table row into the durable store (Turso in production, scope `room`) before exiting. On start it puts them back (`Rooms.restoreLive`: skips expired or existing tables) and removes the saved copies. Room requests wait for that restore, so nobody is told their table expired during startup. Bots resume through the existing restart check; per-table options come from the row.
- Verified: unit 303/303 (new `roomRestore.test.ts`: save, JSON round trip, restore onto an empty database, same view, idempotent, expired skipped); rooms e2e 18/18; a real server process: create and join a table, SIGTERM ("Saving 1 live tables"), wipe the rooms table, start again ("Restored 1 of 1 live tables"), and the guest's state is served.
- Limits: a crash (no SIGTERM) still loses the tables; the night sleep (01:00–08:00 Israel time) and Render's small CPU remain.

## 2.0.66 — Invite a friend
- Each player gets an eight-letter invitation code (no 0/O/1/I) and a link `…/TOUCH/?invite=CODE`, shared from the Rewards sheet (Android share bridge, system share, or copy).
- A player who opens the link keeps the code and sends it once (`POST /api/wallet/invited`). The server accepts it only for a new player (wallet opened in the last two days, no online game paid, not invited before) and never for the inviter themselves.
- When that friend finishes a first online game with a person (friend tables count; bot games do not), both get 20 coins, once. The inviter is paid for up to 10 friends.
- Tables `invites` and `referrals`; the inviter's ledger entry uses a random id, not the friend's key. Deleting a player removes their code and every invitation link they are part of. Privacy policy updated.
- Verified: unit 302/302 (3 new: payment once, refusals, inviter limit and erase); rooms e2e 18/18 (new: the host's code, the friend opens the link, the address is cleaned, the host sees "Friends joined: 1"); main e2e 76/77, the one failure the known deal-timing test, which passed on rerun; Pages check passes; invite section checked at 390px.
- Not verified end to end: the 20-coin payment after a real friend game (covered by unit tests and the game-end hook). The link opens the web game, not the Android app.

## 2.0.65 — Today's rewards: login calendar and daily missions
- Server (`server/wallet.ts`): `today(digest)` and `claim(digest, id)`, worked out from the ledger alone.
  - Login calendar: a run of consecutive days pays 2, 3, 4, 5, 6, 8, then 15 on day 7, and starts again; a missed day starts it again too. Paid once a day (ledger reason `login`, ref = the day).
  - Three missions the server saw done today: play the daily deal (3), play an online game (5, rated or event), win an online game (8). Paid once a day each (reason `mission`).
  - Routes: `GET /api/wallet/today`, `POST /api/wallet/claim {id}`.
- Client: a Rewards medallion under the Daily one, with a count of what waits; `TodaySheet` shows the calendar, the claim button and the missions. English and Hebrew.
- GitHub Pages build: `scripts/check-pages.mjs` predates the computer setup sheet and waited for a game that never started; it now presses Start game. Passes locally.
- Verified: unit 299/299 (3 new); rooms e2e 17/17 (new `today.spec.ts`: claim day 1, +2 coins, missions wait); main e2e 77/77; sheet and lobby checked in 390px screenshots.
- Not verified: the keep-alive calls on Render. Render's metrics API returned no data for this free service, and request logs are not kept on this plan.

## 2.0.64 — Keep the game server awake in active hours (free)
- GitHub runs scheduled workflows only from the default branch, so the keep-alive uses Cloudflare Cron Triggers (free plan) on the site Worker instead.
- `cloudflare-worker.js`: requests go to the static assets exactly as before; the scheduled handler calls `touch-game-eu.onrender.com/api/config`.
- `wrangler.jsonc`: `main`, an `ASSETS` binding and the cron `*/10 6-22 * * *` (every 10 minutes, 06:00–22:59 UTC). Not around the clock: Render's 750 free hours a month are shared by both game servers, and one awake all month would use about 744 of them; this window uses about 530.
- Verified here: `wrangler deploy --dry-run` builds; `wrangler dev --test-scheduled` serves `/` (302), `/TOUCH/` (200), a missing page (404) and runs the scheduled handler. The outbound call to Render could not be checked from this sandbox; to be confirmed on Render's request metrics after deploy.
- GitHub Pages build fix: it failed on the landscape Mahogany test, whose fixed limit (plate bottom < 60px) measured exactly 60 on GitHub's runner. The test now checks what it means: the plates end above the highest pile (here 59px vs 67px). Passes locally.

## 2.0.63 — Launch pages and error reports
- New public pages: `delete-account.html` (how to delete the player and all server data, as Google Play requires) and `terms.html`, both English and Hebrew. Settings › About links to the terms.
- Privacy policy brought up to date: optional account, coins/items/rating on the server, anonymous presence and computer-game statistics, and error reports.
- Error reports: uncaught errors and rejections (at most five per visit) are posted to `/api/error`; the server cleans them (no query or fragment in addresses, short text), logs each repeat once per 10 minutes, caps 30 a minute, and stores nothing.
- Verified: unit 296/296 (2 new); main e2e 77/77; local server logged a cleaned report and served the three pages; delete page checked at 390px.

## 2.0.62 — Watching event matches
- Playoff: a live match cell that is not the viewer's own is a button that opens the spectator view; leaving returns to the event.
- Groups: each group lists its six matches in playing order with live (Watch), result and next states; the viewer's own match is outlined in gold.
- Verified: unit 294/294; rooms e2e 16/16 (club-event now watches a live group match and returns); main e2e 77/77. Group list checked in a 390px screenshot. A live playoff cell was not exercised in e2e (the test event does not reach the playoff).

## All 3D tables sold; bots paced like people (2.0.61)
- Owner's decision: every 3D table is sold.
  - Home sweet home 600 coins, Vacation 700, Gold vein 800 (free since 2.0.43). Club room (900), Mahogany room (1000) and Black velvet (3 Champion coins) are unchanged.
  - A player who had one of the three selected no longer owns it, so their table falls back to a free one.
- Tournament and event bots felt like a computer: 1.5–3 s before a turn, then a fixed 0.65 s between moves. `botWait` (server/rooms.ts) now paces them:
  - before the first move: 2.2–4.8 s, and about one turn in seven up to 2.6 s longer;
  - between moves: 0.77–2.1 s, with about one move in eight hesitating a further 1.6–3.9 s;
  - once half the turn clock is gone, 0.44–0.77 s, so a bot never runs out of time.
- Verified: unit tests 294/294 (3 new for the pace: the spread, the hesitations, the quicker hand); rooms e2e 16/16 (including the event with bots). Main e2e 75/77 in the full run; both failures passed when rerun: the table test after owning the three tables, and the flaky landscape Mahogany phone test.

## Online and tournament tables like the computer game (2.0.60)
- Reported from a tournament game on a phone: the table could not be changed, the header was cut off (language picker, an eye button and "Menu"), and the TOUCH button sat below the screen.
- Cause: online games (friends, quick match, tournaments, events) still used the old table screen: green felt only, with the old header.
- Fix (`OnlineRoom`):
  - The player's own table (`useTableClass`), including the 3D tables.
  - The same header as a game against the computer: the brand and the round ⚙ table menu.
  - The menu offers: resume, sound / card marks / graphics, Customize table (the owned skins list), Invite to watch, and Leave table.
  - Without the overflowing header, the footer and TOUCH are back on screen.
- Verified: screenshots at 360×800 of a friend game on green felt and on the Mahogany room, with the menu and Customize table open. Unit tests 291/291. Rooms e2e 16/16, after updating the stale assertion for the 2.0.53 return link. Main e2e 76/77: the landscape Mahogany phone test is flaky (it also failed before this change, and passed 2 of 3 alone).

## 3D tables on iPhone: photo background (2.0.59)
- An iPhone user's video (home-screen app): on a 3D table the piles were laid out in perspective, but the photograph was missing, leaving the table black.
- Likely cause: the table background was one `background` shorthand with a CSS variable inside (`var(--photo, …)` for position and size), and each table's own rule then replaced only `background-image`. Safari is known to drop such a declaration.
- Fix: longhands (`background-color`, `-image`, `-repeat`, `-position: var(--photo-at)`, `-size: var(--photo-size)`), and the board sets the two variables separately.
- Verified in Chromium: unit tests 291/291; main e2e 76/77 in the full run, where the failing test (landscape Mahogany on a phone) passed alone; the 3D tab test covers each photo table's picture. Not verified in Safari or on an iPhone (no WebKit here), so the cause is not confirmed.

## Home-screen app does not bounce (2.0.58)
- The owner's iPhone video: opened from the home screen, the lobby scrolled and bounced up and down.
- Fix (only in `display-mode: standalone` / `fullscreen`): `html` and `body` are fixed at full height with no scrolling or overscroll; only `#root` scrolls, and only when a screen is taller than the phone, with `overscroll-behavior: none`.
- Verified: build; in Chromium emulating an iPhone 13 with the same rules, the lobby fits (664 of 664 px) and a scroll leaves the page at 0. Not verified on a real iPhone, where Safari's home-screen viewport can differ.

## No full screen on tap (2.0.57)
- The owner found the tap-to-full-screen from 2.0.55 doubled the home-screen app's full screen, so it is removed. Full screen now comes only from opening the game from the home screen (2.0.56).
- Verified: tsc; unit tests 291/291.

## Home-screen app, full screen (2.0.56)
- Requested by the owner: like a site added to the iPhone home screen, the game should open without the browser bar.
- `public/manifest.webmanifest`: name, `/TOUCH/` start and scope, `display: fullscreen` (`standalone` as fallback), theme colors, 192 and 512 icons. In `index.html`: the manifest link, `mobile-web-app-capable`, `apple-mobile-web-app-capable`, status bar style `black`, and the title.
- Home-screen install only: no service worker and no offline mode.
- Verified: the build emits the manifest (valid JSON) and links it as `/TOUCH/manifest.webmanifest`; unit tests 291/291. Not verified on an iPhone or Android home screen.

## Full screen in phone browsers during a game (2.0.55)
- The owner found the browser's address bar distracting during play. In a phone or tablet browser (coarse pointer, not the Android app), the first tap during a game (computer, online, tutorial or intro) now puts the page in full screen (`requestFullscreen`, navigation UI hidden). Browsers allow this only from a tap; iPhone Safari does not support it and keeps its bar.
- Exiting full screen with the system back gesture is respected until the next tap in a game.
- Verified: Chromium emulating a Pixel 7: not full screen in the lobby, full screen after a tap in a game. tsc; unit tests 291/291; main e2e 76/77, where the failure was the known deal-timing test (1131 ms against 1100 ms on a loaded container, desktop, where this code does not run), which passed 4 of 5 alone.
- Account trace from the phone: the server log showed "Account sign-in: exists" (the Google account already holds another player), so the sign-in reached the server and was verified.

## Sign-in tracing and a longer wait (2.0.54)
- Reported: after the return button the app opened but was not saved. Render keeps no request logs on this plan, so the server now logs one line per attempt: "Account sign-in: saved/exists/switched", or "Account sign-in failed: <reason>". No ids or tokens are logged.
- The sign-in request now waits up to 60 seconds (other account requests 20), since a sleeping Render instance can take most of a minute to wake.
- Verified: tsc; accounts unit tests 6/6. The real phone flow is still not verified.

## Browser sign-in page: return button (2.0.53)
- Reported on a phone: after "Continue as …", the page stayed on "Returning to the game…". Chrome does not open an app from a script without a tap.
- Fix: after Google's answer the page shows a "Return to the game" button. It is an Android intent link (`intent://link?credential=…#Intent;scheme=touchgoogle;package=…;end`), which the player taps. The web page changed; the APK did not.
- Verified: in Chromium with Google's library and the config stubbed, the answer shows the button with the intent link and the signed-in message. Not verified on a real phone.

## Android: Google's answer now finishes the sign-in (2.0.52)
- Reported on a phone: after Google, the browser asked to open TOUCH and the app opened, but nothing was saved. Render had no request to `/api/account/google`, so the answer never reached the server.
- Causes: the app handed the answer to the page before the page had loaded, and the page took it only while Settings › Account was open.
- Fixes: the wrapper keeps the answer until the page has loaded (`pageReady`). The launch mode is now `singleTask`, so the browser returns to the open app. The game opens Settings › Account by itself when the answer arrives, and that page sends it to the server.
- Verified: tsc; unit tests 291/291; main e2e 77/77; rooms e2e account specs 3/3 (new: the wrapper's script, run in the lobby, opens the account page and posts the answer to the server, which refuses a made-up token).
- Not verified: the return on a real phone and a real Google sign-in (needs the new APK from the release workflow).

## Google sign-in in the Android app (2.0.51)
- Google does not allow sign-in inside an app's own web view, so the app now opens the sign-in in the phone's browser: Settings › Account › "Continue with Google" opens `public/link-google.html` (served with the game).
- That page shows Google's button. After the answer, it opens `touchgoogle://link?credential=…` (a Google ID token, which expires within an hour). The app's `TableActivity` accepts only that scheme and host, checks the token's shape, and hands it to the page as `window.touchGoogleCredential`. The page then signs in as the app's own player, so the app's wallet, items and rating follow the save.
- Manifest: a BROWSABLE intent filter for `touchgoogle://link`, and `singleTop` launch mode, so the browser's return reaches the open app.
- Verified: tsc; unit tests 291/291; rooms e2e account specs 2/2 (in-app button opens the browser page; the page is served with the game). The Java and manifest changes were checked only for syntax (manifest XML parses; the Java file compiles except for the Android SDK classes, which are not installed here).
- Not verified: building and signing the APK (the owner's private step, `android/build.sh` and `bundle.sh`), the return link on a real phone, and a real Google sign-in end to end. Until a new APK is published, the installed app still shows "coming to the app soon".

## Admin: every player listed, guest or saved (2.0.50)
- Admin › Players shows "Newest players": every player who opened the app, newest first, straight away, rated or not, named or not. Each row shows "Guest" or "Saved · Google".
- Source: the existing device statistics (every app open is recorded hourly), ordered by insertion. The list is capped at 40.
- Verified: tsc; unit tests 291/291; rooms e2e admin and account specs 4/4; a local server recorded a new guest and `GET /api/admin/players` returned it with `account:false`.
- Limitation: a guest without a name shows as "Unnamed" until they play online. The live admin and a real Google sign-in were not checked end to end here.

## Save progress with Google (2.0.49)
- Optional sign-in: Settings › Account shows "Guest player" or "Saved with Google". "Continue with Google" (Google Identity Services, popup) sends Google's signed ID token to `POST /api/account/google`.
- The server (`server/accounts.ts`) verifies the token against Google's published keys, the client id, the issuer and the expiry. It keeps only `sha256('google:'+sub)`, the player's digest and the device token sealed with AES-256-GCM under `ACCOUNT_SECRET`. No email, name or picture is read or kept.
- Another device that signs in with the same account is asked first, then takes over the saved player (same token, so wallet, items, rating and name follow with no other server change).
- Sign out of this device (a fresh guest) and "Delete my player and data" (`POST /api/account/delete`: account link, wallet, items, ledger, rating and name, device statistics and daily results).
- Admin: a "Google" chip in the player lists and "Saved with Google" / "Guest on one device" on the player card. Players are identified by name#tag only.
- Off unless the server has `GOOGLE_CLIENT_ID` and an `ACCOUNT_SECRET` of at least 32 characters; then the page says "coming soon". The Android app shows "coming to the app soon".
- Privacy page: new section on the optional Google sign-in (English and Hebrew).
- Verified: tsc; unit tests 291/291 (6 new in `tests/accounts.test.ts`); main e2e 76/77 in the full run, and the one failure (deal timing under a second) passed 3/3 when rerun alone; rooms e2e 14/14 (new `room-e2e/account.spec.ts`: guest state, Google button, delete for good). Account page screenshot checked at 390 px in Hebrew.
- Limitation: real Google sign-in is not tested end to end here; signature checking is tested with a local RSA key.

## Mahogany room in 3D on a phone held sideways (2.0.48)

On a short landscape screen (up to 540px tall) the Mahogany room now lies in 3D as well:
- The photo takes the whole height (`--photo-wide: 2`).
- The joined plates sit small at the top, between the brand and the menu.
- The TOUCH button (with its lamps), Hint and the other buttons stand in a column at the right, beside the lanes.

Verification:
- Unit tests 285/285; main e2e 77/77 (new: a phone on its side); rooms e2e 13/13.
- I checked screenshots by eye at 844x390, 915x412 (Hebrew) and 667x375.

## Card back emblem in the seal (2.0.47)

The round seal on each plate now shows only the emblem at the centre of that player's card back (for example the T medallion, or the moon on Celestial), not the whole card (`BackEmblem` in `Card.tsx`). Unit tests 285/285, main e2e 76/76.

## Gold lamps, plates as in the reference, Mahogany room in landscape 3D (2.0.46)

- **TOUCH calls:** three small gold spade lamps above the TOUCH button. A lamp glows while its call is available and goes dark after a wrong call.
- **Plates on the photo tables:**
  - Built from the owner's reference: walnut plates in a gold bezel on a bronze bar, fully joined.
  - On the seam sits a gold diamond with a smaller diamond set inside it, so it reads as 3D.
  - The seal shows the player's card back on a colored disc in a gold ring.
  - I compared the result side by side with the reference image.
- **Mahogany room in landscape:**
  - Its landscape photograph (`photo-table-wide.webp`) with its own perspective (`TABLE_TO_WIDE` in `photoTable.ts`, a ground plane that vanishes where the table's sides meet).
  - The opponent's piles sit above the foundations and the player's below, and the joined plates sit at the top over the empty chair.
  - Other photo tables stay flat in landscape.
  - The 3D class (`table-plane`) is now set by `useTableClass` and no longer by an orientation media query.

Verification:
- tsc clean; unit tests 285/285 (new: the landscape layout at 4 screen sizes).
- Main e2e 76/76 (new: Mahogany in landscape is 3D, Club stays flat); rooms e2e 13/13.
- Screenshots checked by eye: 1440x900, 1180x820 in Hebrew, 412x915 and 844x390.

## In-game status: aces over TOUCH, card backs on the plates (2.0.45)

- **TOUCH calls:** the dots are gone from the seat plates. The calls left now show as three small aces just above the TOUCH button: lit for each call left, dim for each one spent. This applies vs the computer, online, in the intro round and in the tutorial (`src/ui/TouchCalls.tsx`). Each seat keeps its count in a label for screen readers.
- **Seal:** the round seal on each plate shows that player's card back. It is the same art as the player's stock pile, and the opponent shows the opponent back.
- **Photo tables in portrait:** the two plates are dark pills with a gold rim, joined in the middle by a small gold diamond.

Verification:
- `tsc` clean, unit tests 284/284, main e2e 75/75 (with a new check for the aces and backs), rooms e2e 13/13.
- I checked screenshots by eye on a phone (390, Hebrew, Home table; English, felt) and on desktop (1440).

## Champion coin prices (2.0.44)

The owner approved the prices. These items are now sold only for Champion coins, one per official event won:
- Black velvet (3D table): 3;
- Royal sunburst (card back): 2;
- Celestial (card back): 2;
- Champion crown (TOUCH button): 1.

Nothing is sold for Ace coins yet.

Verification, run here:
- `npm test`: 284 passed.
- The e2e tests for skins and Customize table: 3 passed.
- The rooms e2e test for the wallet: 1 passed.

## New app icon and three free 3D tables (2.0.43)

The owner sent new art.
- **App icon:**
  - The ace of spades with its gold ring is cut from the owner's picture, without the glow around it.
  - The card is masked by its four corners. The ring is kept along a fitted ellipse.
  - It sits on the game's deep emerald.
  - It replaces the web icons (192, 512, Apple touch), the Android launcher icon (now a PNG), the store icon, and the page favicon (transparent, 64 px).
- **Three new 3D tables, free for everyone:**
  - *Home sweet home* (בית חם): a living room, warm wood and a taupe top;
  - *Vacation* (חופשה): a terrace over the sea, with a teal felt;
  - *Gold vein* (עורק הזהב): black marble with gold veins.
- Each photo is scaled and placed so its table top lies where the club room's does. The existing perspective is unchanged and fits them. Gold vein came already framed like the club room.

Verification, run here:
- `npm test`: 284 passed.
- Main e2e: 75 passed. The 3D tab test now covers all six photo tables, each with its own picture.
- Screenshots of a game on each new table at 390×844 were checked by eye: `docs/screenshots/navigation/table-*-390.webp` and `app-icon.webp`.

Limitations:
- The two new 1086×1448 photos were enlarged about 1.44×, so they are slightly softer than the club room.
- The Android icon was not built into an APK here.

## Event poster, TOUCH buttons without a background, three coins (2.0.42)

The owner reviewed the local 2.0.41 and asked for three changes.
- **Club leads with an event poster.**
  - The next event fills a poster in its own colors: the crest, the name and tagline, a large countdown, the prize (the event's card back, 100 coins and a Champion coin), the seats taken, and Register / Open / Results.
  - With no event scheduled, the poster says "Next event coming soon" over the three event card backs.
  - Under it, two smaller dark invitations sit side by side:
    - a private tournament, with a small gold bracket and Create;
    - the daily deal, with its streak ring.
  - Live games follow as a slim strip.
  - Events data comes from one `useNextEvent()` hook, shared with the lobby medallion.
- **TOUCH buttons are rows.**
  - Each button is shown large, with no card or background, and its name and status beside it.
  - Card backs and tables keep a grid, also without a card behind each item; the equipped item has a gold ring on its art.
- **Three coins, drawn from the owner's pictures.** The coins were cropped from the uploaded images onto transparency, as WebP at 64 and 256 px.
  - *Coins*: the gold T with an ace. It replaces the old coin everywhere.
  - *Champion coin*: laurel, spade and crown. One for each official event won, once per event. Private tournaments give none.
  - *Ace coin*: two gold cards, for very special items. There is no way to earn it yet; the wallet shows 0 and "coming soon". Nothing is sold for money.
- **Server:**
  - wallets gain `champion` and `ace` balances and the ledger a `currency` column, added in place to existing tables;
  - purchases spend the item's own coin;
  - the owner's grant tool and player card handle all three coins;
  - coin statistics count everyday coins only.
- **No item is priced in the special coins yet.** A price table is waiting for the owner's approval.

Verification, run here:
- `npm test`: 284 passed. This includes new wallet tests for the separate balances, the once-per-event Champion coin, a purchase in Champion coins with a short balance refused, and an older wallet opening with zero special coins.
- Main e2e: 75 passed. This includes a new check that a TOUCH row has no background and the name sits beside the button.
- Rooms e2e: 13 passed. This includes the Club poster for a scheduled event, Champion/Ace at 0 in the wallet, and an owner grant of a Champion coin.
- Screenshots: `docs/screenshots/navigation/coins-*.webp`.

Limitations:
- How players earn the Ace coin, and which items cost special coins, are not decided yet.
- The header wallet icon is unchanged.

## A visual pass on the new navigation (2.0.41)

The owner reviewed 2.0.40 and asked for four changes. He chose the direction for each one.
- **The bottom bar is now a floating dock:**
  - a capsule of dark glass with a gold hairline;
  - the open tab is a gold pill with its name, and the others show only their icon;
  - new engraved icons: a spade, a crown, a fan of cards and a laurel medal.
- **Club: the daily deal leads, and the rest follows in a lighter layout.**
  - The daily deal is a deep-emerald hero card. It has the medallion, the status, the streak and the best streak, a ring of seven beads for the week, and a gold Play/Results button.
  - Events and the private tournament sit side by side as tiles, each with an engraved icon.
  - Live games is a plain section under a gold divider, with no box.
- **Skins:**
  - TOUCH buttons are shown as the button alone, with no felt behind them.
  - The four categories are fixed tiles that are always all in view, each with a picture of what is in use and its owned/total count. Nothing scrolls sideways any more.
  - Items sit on soft ivory cards, with a gold lock badge.
- **Achievements are a collection of struck medals:**
  - gold when earned, dark bronze (full colour) when not, each with its own emblem (`src/ui/medals.tsx`);
  - every card shows the condition, then either the date earned, a progress bar (wins, correct calls, the live daily streak) or "Event reward" / "Coming soon";
  - the reward is shown as the item itself at its real shape, and opens in Skins;
  - the overview lists the three medals closest to being won.
  - `achievementProgress()` reads only records that already exist.
- **No changes** to the engine, the economy, the server or the storage keys.
- **Limitations:**
  - Progress toward the daily streaks counts the live streak, not the best one.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck and build passed.
  - `npm test`: 282 of 282 passed, including a new `achievementProgress` test.
  - Main e2e: 75 of 75 passed. New checks: all four category tiles are in view at 360 px, a TOUCH button preview has no background, and a medal shows 3/10 for three wins.
  - Rooms e2e: 13 of 13 passed.
  - Screenshots (`docs/screenshots/navigation/polish-*.webp`) were taken against the rooms server at 390, 844 and 1440, in Hebrew and English, and checked by eye.

## Navigation and UX refactor: Play, Club, Skins and Progress (2.0.40)

- **Before:** the lobby header had five icons (★ progress, a cup, live games, a coin shop and settings). Settings held two sub-pages ("Game vs computer" and "Table & cards", with every cosmetic as swatches and locked notes). The coin shop and My progress were separate sheets that each listed cosmetics again. The in-game menu offered Settings, Restart, Rules and Main menu.
- **Now: four destinations in a bottom bar, shown only in the lobby.**
  - **Play:** Find a player, With a friend, Computer and Learn, plus the resume chip, the daily medal and the event medallion.
  - **Club:** a Daily deal card (status, streak and best, then Play or Results). Its sheet now holds the streak, the best streak, the coins and the calendar, moved from Progress, as well as the leaderboard.
    - Events, with an empty state.
    - The private tournament, with the note "Does not affect your online rating".
    - Live games inline, with an empty state.
  - **Skins:** the one place for TOUCH buttons, card backs, 2D tables and 3D tables.
    - All / Owned / Locked filters and an owned/total count per category.
    - Each item is equipped, owned or locked. Locked items stay in full colour with a small lock, and exclusives sit inside their own category with a badge.
    - Item details: a preview at the table (the current table, back and button with this item swapped in) and how the item opens (achievement requirement, event requirement, price).
    - Buying asks for confirmation ("Spend N coins on X?"), then offers Equip. When an item can't be bought, the details say "N more coins needed" or "Connect to the internet to buy".
  - **Progress:** Overview (rating, summary, achievements bar), Achievements (each reward opens in Skins) and Records. There are no cosmetics and no calendar here.
    - The rating panel says it is connecting while the service wakes up, and has a Try again button on failure.
- **Header:** the wallet (balance) and the settings gear only. The wallet sheet shows the balance, how to earn, recent entries and a "Browse skins" button.
- **Computer setup dialog** from Play now / Computer: difficulty, pace and highlight, then Start game. It is remembered between games; the difficulty stays fixed during a match.
- **Settings:** sound, card marks, graphics, language, layout and About, as one list. It saves as it goes, with no Done button. The hidden seven-tap gift is kept.
- **In-game table menu:**
  - Resume game.
  - Sound, card marks and graphics.
  - Pace and the highlight, for computer games only.
  - Customize table: owned items only, a tap equips.
  - Rules.
  - Restart game, with a confirmation.
  - Leave game, with a confirmation, for computer games.
- **Code:**
  - New files: `src/ui/cosmetics.ts` (the single catalogue and `standing()`), `src/ui/Skins.tsx` and `src/ui/ClubPage.tsx`.
  - Renamed and rewritten: `Shop.tsx` → `WalletSheet.tsx` and `ProgressSheet.tsx` → `ProgressPage.tsx`.
  - Rewritten: `Settings.tsx`.
  - Updated: `App.tsx` (tabs with browser Back, the setup dialog, the table menu), `DailyBoard.tsx`, `ClubEvent.tsx`, `WatchRoom.tsx` and `Ratings.tsx`.
  - New CSS, and Hebrew strings for every new label.
  - No engine, rules, protocol, economy or storage-key changes, and no new dependencies.
- **Limitations:**
  - The online room has no in-game settings menu; it is unchanged.
  - In RTL, the skin preview mirrors the card and the button.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck and build passed.
  - `npm test`: 281 of 281 passed, including the new `tests/cosmetics.test.ts` (catalogue, categories, exclusives, standing).
  - Main e2e: 75 of 75 passed. It was updated for the new navigation: Skins filters and details, the Club daily card and calendar, Progress sections, the setup dialog, settings without Done, and the table menu with Customize and the confirmations.
  - Rooms e2e: 13 of 13 passed. The wallet flow now goes through Browse skins, a confirmed purchase and Equip; the tournament and live games now come from Club.
  - Screenshots (WebP) in `docs/screenshots/navigation/`: portrait 390×844, landscape 844×390 and desktop 1440×900, in Hebrew and English. They were checked by eye.

## Black velvet is a 3D table (2.0.39)

- **The shop-exclusive Black velvet table is now a 3D table,** the same room as the Club room. The felt is black instead of green, and the wood, brass, lamp light and room stay as they are.
  - **The picture:** `src/ui/velvet-table.webp` was made from `club-table.webp` by turning only its green hues grey-black. The painting was left untouched. The felt under the lamp keeps a grey sheen.
  - **In the settings** it sits in the "Table 3D" group after the Club room. `tableClass` now gives every photo table the photo layout.
  - The flat velvet felt colors were removed.
- **Limitations:**
  - The armchair behind the table keeps a dark green tint, because its edges are olive rather than green.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck passed.
  - The table-color e2e now expects 7 flat and 3 photo tables (Mahogany, Club, Black velvet), each with its own picture, and passed.
  - A game on Black velvet with the sunburst back was screenshotted at 390 px in Hebrew and English and checked by eye.
  - Full main e2e: 75 of 75 passed.

## A harder coin economy, shop exclusives and the wallet in the admin (2.0.38)

- **Coins are now slow, on the owner's request:** saving for an item takes many games and many days, so players come back.
  - **Welcome:** 50 coins (was 100).
  - **Against the computer:** only a win against the Expert pays, 1 coin, up to 20 a day, from 45 seconds long. Easy, Normal, Hard and losses pay nothing.
  - **Rated games** are the main income: 5 for a win and 1 otherwise, up to 20 paid games a day (Israel day).
  - **Daily deal:** 5 for a win, 1 for playing it.
  - **Events:** 5 for each player, 100 for the champion.
  - **A friend's table and a private tournament pay nothing,** including their champion.
  - **Achievements:** 5–50 each (was 50–250).
- **Prices:**
  - card backs 300–800;
  - TOUCH buttons 600–1200;
  - tables 400–1000.
- **Three shop exclusives,** sold only for coins:
  - Royal sunburst back, 2,500;
  - Celestial back, 3,000;
  - Black velvet table, 4,000.

  They have new art in `backs.tsx` and `table.css`, and their own section in the shop.
- **The shop's "How to earn coins"** lists the new values, the daily limit on rated games, and that friend games and private tournaments pay nothing. An online round shows coins only when it is rated.
- **Owner's admin:**
  - **The player card** shows the coin wallet:
    - balance, earned in total, spent in the shop, and when it opened;
    - the items owned (bought, or kept from before the shop);
    - the last 20 entries.
  - **"Give or take coins…":**
    - takes an amount and a required reason;
    - a deduction never takes the balance below zero;
    - every change is a ledger entry (source `grant`) and a line in the activity feed.
  - **Statistics** add:
    - coins earned and spent in the period, items bought, wallets, and the coins players hold now;
    - coins earned each day (the readout also shows spent and items);
    - where coins came from, and the best-selling items.
- **Limitations:**
  - Wallets opened while 2.0.34 was live kept the old welcome of 100 and the old achievement values. Few or no players opened one in that window. The owner can correct a balance from the admin.
  - Coin statistics count the ledger by Israel day.
  - Item names in the admin are short ids (for example "Sunburst · back"), not the game's translated names.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck passed. 276 unit tests passed (`npm test`), including the new balance, the rated daily limit, owner grants and coin statistics.
  - Rooms e2e: 13 of 13 passed. The wallet test now runs on the server with an owner key: 50 welcome coins, "250 more coins needed", an achievement adds 25, the owner gives 300 through the admin API, buying the silk back leaves 75, wood shows "Buy · 600", and the owner's player card shows the balance, the item and the entries.
  - Main e2e: 73 of 75 passed in the full run. The table-color test expected 7 tables; with the velvet table there are 8, so the test was updated. The proof test timed out waiting for "Reset proof" under load. Both then passed when run again on their own. After merging the other agent's lobby wallet case and coin art (2.0.35–2.0.37): typecheck passed, 276 unit tests passed, the rooms wallet test passed, and the main e2e passed 75 of 75.
  - Screenshots at 390 px in Hebrew and English were checked by eye:
    - the exclusive section;
    - the sunburst reveal after buying;
    - celestial and velvet with the coins still missing;
    - the earn list;
    - the admin wallet card, the give/take form and the coin statistics.

## A coin wallet and a shop (2.0.34)

- **Coins are earned only by playing.** There is no purchase with money: no Google Play billing and no payment code. The ledger reserves a source value for future coin packs, with no code behind it.
- **Earning,** all values in `src/ui/shopItems.ts`, which the server and the game share:
  - **Welcome:** 100 coins.
  - **Against the computer:** a win pays 5 / 10 / 20 / 35 by difficulty, and a loss pays 2. At most 30 paid games a day, each at least 45 seconds long.
  - **Daily deal:** 25 once a day.
  - **Online:** a rated round pays 30 for a win and 5 otherwise; a win at a friend's table pays 10, up to 10 a day.
  - **Events:** 20 for each player and 300 for the champion. A private tournament champion gets 60, up to twice a day.
  - **Achievements:** 50–250 each, paid once per device.
- **The shop,** opened from the coin chip in the lobby:
  - **Card backs:** the 10 collectible backs, 150–400 coins each.
  - **TOUCH buttons:** leather, gold coin, amethyst and the crown, 300–600 coins. Achievements still unlock the first three. The golden ace is now everyone's free default; it used to be the Expert achievement reward.
  - **Tables:** burgundy, slate, wood, Club room and Mahogany room, 200–500 coins. Emerald and navy stay free.
  - Each item shows a preview, its price, "Owned" or "In use", and how many coins are still missing. Buying asks for confirmation. A back opens with the reveal card, and "Use now" equips it.
  - A locked item in the settings explains how to earn it and shows "Buy · price", which opens the shop at that item.
  - The shop also lists how to earn coins and the latest wallet entries.
  - A game against the computer shows "+N coins" on its result, and an online round shows its coins on the round's end.
- **Server (`server/wallet.ts`):**
  - Tables `wallets`, `owned` and `ledger` live in Turso, next to the ratings, keyed by the device digest.
  - Every credit is a ledger row keyed by (device, reason, reference), so a game, day, event or achievement is never paid twice.
  - A purchase checks the balance and records the item in one transaction.
  - Routes: `GET /api/wallet`, and `POST /api/wallet/sync`, `/earn` and `/buy`.
  - The server pays rated and friend games, the daily deal, events and tournaments by itself. The game reports games against the computer and achievements.
  - A block from "everything" also closes the wallet.
- **Players who were already playing:**
  - On the wallet's first sync, a device's achievements already earned are paid.
  - The shop items in use (at most one back, one table and one skin) stay that player's for free.
- **Game (`src/ui/wallet.ts`):**
  - The game keeps a copy of the wallet for showing it offline.
  - It also keeps an outbox of coins not sent yet (no network, or the server asleep). The outbox is sent when the lobby shows.
- **Limitations:**
  - The wallet belongs to the device: reinstalling the app or clearing its data starts a new one.
  - Games against the computer and achievements are reported by the game. The daily limit and the minimum game length limit faking but cannot prevent it.
  - Owned items are also cached on the device. Editing the browser's storage can show an item on that device, but it gives no coins.
  - A new device can claim the items it has in use once, through its saved preferences.
  - Without the game server (local development, and the Android app's offline copy), the shop is hidden and only items already owned on that origin open.
  - The store-only items and the wallet in the owner's admin are not done yet: they are the next stage.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck passed. 274 unit tests passed.
    - New `tests/wallet.test.ts` (5 tests):
      - welcome coins, and a game paid once even when it is sent again;
      - no pay for short games, the daily limit, and the next day;
      - buying without enough coins, buying twice, and the balance and items surviving a restart on the same store;
      - achievements paid once, and the first sync keeping one item in use per kind;
      - server credits with daily limits, and bots ignored.
    - The achievement tests now cover the free golden ace and an item kept from the preferences.
  - Rooms e2e: all 13 tests passed. New `room-e2e/wallet.spec.ts`:
    - the lobby shows 100 coins;
    - the shop says how many coins are missing;
    - an achievement is paid once;
    - a back is bought, equipped and open in the settings;
    - the wood table shows "Buy · 300".
  - Main e2e: all 75 tests passed. The table color and TOUCH skin tests now own the shop items through a saved wallet. The skin test checks that four skins are locked on a fresh profile.
  - Screenshots in Hebrew and English at 390 and 1440 px, on a local server with test coins: the lobby chip, the shop, an item's sheet and a purchase. They led to square table previews.
  - After the push, the deploys were checked:
    - Cloudflare serves the 2.0.34 bundle.
    - Render runs 2.0.34 and logged "Ratings are stored in Turso" and "Restored 0 events and 0 running tournaments".
    - `/api/wallet` without a token answers 401.

## Players, moderation and the statistics screens in the admin (2.0.33)

- **Players tab:**
  - Search by name or name#tag. The top 20 rated players and the blocked list show when not searching.
  - The player card shows:
    - rating, tier, rank and rated games;
    - first seen, last seen and days played;
    - platform, language and app version;
    - online now;
    - events in the last 90 days, with titles won.
  - Actions:
    - **Block** from rated play, from events and private tournaments, or from everything online. Each block takes a private reason and lasts 1 day, 7 days, 30 days or has no end.
    - **Unblock.**
    - **Change name:** players see the new name everywhere. "Let them use their own name" undoes it.
    - **Reset rating** to 1200 with no games, after a confirmation sheet.
  - The server enforces blocks:
    - Find a player answers 403, and the player sees "Rated play is closed for you" with no retry;
    - events, private tournaments, friend tables and the daily challenge each refuse by scope;
    - play against the computer is never blocked.
  - Blocks and forced names are mirrored in Turso and survive restarts. Every action is in the activity log.
- **Statistics tab:** 7, 30 or 90 days.
  - Tiles:
    - average players a day, with the peak day;
    - new players;
    - returning visits;
    - online now.
  - Players each day: a stacked chart of returning players (gold) and new players (blue), with a legend. Hover or tap a day for its numbers.
  - Retention: how many new players came back within 1, 7 and 30 days, plus a table by first day. A window shows "–" until enough days have passed.
  - Busy hours: a weekday × hour map in Israel time, with the busiest hour.
  - Games by kind (computer, rated, friends, private tournaments, events, daily challenge).
  - Against the computer, by level: games, the player's win rate, average length and correct TOUCH calls per game.
  - Rating tiers, event seats (players vs. bots per event), platform, language and app version.
  - Chart colors were checked with a palette validator against the admin background: lightness, chroma, color-blind separation and contrast.
- **Phone layout:** the admin's bottom bar shows Overview, Events, Live and Players, with Statistics, Lobby and Activity under "More". The computer's side rail shows all seven.
- **Fixes:**
  - The owner's own visits to `#admin` no longer count as a player in the statistics.
  - Rated-play blocks also catch the search heartbeat, which sends no action field. The e2e test caught this.
- **Limitations:**
  - A player's name is known only after they play online (search, a friend table, an event or a tournament). Players who only play the computer appear without a name and can't be found by name.
  - Statistics count devices, not people: one person on two devices counts twice. Counting started in 2.0.31, so there is no history before it.
  - Retention means "came back within N days", not "on day N".
  - The registration-to-arrival rate for events is not measured yet.
  - The server's refusal messages for blocks are in English. Only the Find a player screen shows a translated message.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck passed.
  - 268 unit tests passed. The 5 new tests in `tests/players.test.ts` cover:
    - search by name and name#tag, and the player card;
    - block scopes, expiry and unblock;
    - an event refusing a blocked player;
    - a forced name reaching other players, a rating reset, and clearing the name;
    - the statistics: days, retention within 1/7/30 days, the heat map, games against the computer, audience, rating tiers, and an invalid range.
  - Rooms e2e: all 12 tests passed.
    - New: the owner finds a player by name on a phone and blocks rated play. The player's search shows "Rated play is closed for you", and after an unblock the search runs again.
    - The lobby test now opens Lobby from "More" on a phone.
  - Main e2e: all 75 tests passed.
  - Screenshots of Players (list, search, card, block form), Statistics (with a tapped day) and the More menu were checked in Hebrew and English at 390 and 1440 px. They used demo data seeded into a local database, never real data. They caught and fixed:
    - the rating hidden on a phone's player list;
    - the device language not following the admin's language;
    - the rating and tier order in RTL.
  - After the push, the deploys were checked:
    - Cloudflare serves the 2.0.33 bundle.
    - Render runs 2.0.33 and logged "Ratings are stored in Turso" and "Restored 0 events and 0 running tournaments".
    - `/api/config` answers with every feature on.
    - `/api/admin/players` without a key answers 403.

## The owner's admin, events kept in Turso, lobby control and anonymous statistics (2.0.31)

- **Admin app (`#admin`, `src/ui/admin/`):**
  - A separate chunk loaded with `React.lazy`; players never download it.
  - Deep navy with gold, Hebrew and RTL by default, with English.
  - A bottom tab bar on a phone and a side rail on a computer.
  - Sheets for forms, toasts with undo, a confirmation sheet for destructive actions, and refresh every 5–20 s while visible. Times are Israel time.
  - Sign-in: the `TOUCH_ADMIN_KEY` key, kept on the device for 30 days. A key saved by 2.0.30 is kept.
  - The server allows five wrong keys a minute per address, then answers 429.
  - Tabs:
    - **Overview:**
      - Server health: awake since, version, whether Turso is connected.
      - Online now (app open in the last 5 minutes), live tables, players searching.
      - The next event, with a countdown and the registration meter.
      - Today against yesterday, with trend lines: players, new, returning, online games, games against the computer, daily challenge.
      - Latest activity and quick actions.
    - **Events:**
      - Upcoming / live / ended / cancelled.
      - Per event: edit, +10 minutes, start now, cancel, duplicate, and the registrant list with removal.
      - The form:
        - the theme and an optional name;
        - quick times ("Tonight 21:00", "Tomorrow 21:00", "In 1 hour", "In 15 min");
        - the size, 8 or 16;
        - repeat weekly;
        - the bot label shown or hidden, the bot level (Medium / Hard / Expert), 30/60/90 s per turn;
        - the minimum number of real players (fewer, and the event is cancelled at the start);
        - when the event appears in the lobby;
        - a live preview of the lobby medallion.
      - Weekly series can be paused, resumed or deleted. The server keeps the next event of each series scheduled.
    - **Live:**
      - Per running event: progress, the tables in play (watch, decide), bot matches, waiting matches and the players.
      - Actions:
        - **Decide** a match;
        - **Bot takes over** a player's seat (the bot continues from the position);
        - **End now**: the leader by points, then by rating, is crowned.
    - **Lobby:**
      - An announcement in Hebrew and English, with a style (info / event / important), an optional link to an event, an expiry time and a preview.
      - Maintenance mode, with a message.
      - Switches for Find a player, private tournaments, events, the lobby medallion, the daily challenge and spectating, each with undo.
    - **Activity:** a log of the owner's actions and the events' milestones (registered, drawn, champion, cancelled), kept across restarts.
- **Kept across restarts (`server/durable.ts`):**
  - Render's free disk is wiped on every restart and deploy, so events, series, running event tournaments, the lobby settings and the activity log are mirrored in Turso. The mirror holds a `durable` table and is written within about a second, and on shutdown.
  - On boot the server restores everything before it listens.
  - A table that was in play during a restart is replayed: its match is opened again from the start.
- **Players' side:**
  - The lobby reads `/api/config` on open and every three minutes:
    - the announcement shows above the actions; a player can put it away for the visit, and "Open" goes to the linked event;
    - in maintenance the online buttons disappear and "Play now" plays the computer;
    - switched-off features are hidden.
  - The server also refuses what is closed (503).
  - In an event with the bot label hidden, players see bots as ordinary players; the admin always sees them.
- **Anonymous statistics (start counting from this version):**
  - The app sends a presence beacon (`/api/hello`: language, platform, version) on open and every four minutes while visible. The server stores only a SHA-256 digest of the device's random token, and writes at most once an hour per device.
  - A finished game against the computer sends its difficulty, result, length and correct TOUCH calls (`/api/stat`).
  - Online, event, tournament and daily games are counted on the server.
  - Daily totals are written to Turso about once a minute.
- **Limitations:**
  - The statistics screens (retention, peak hours, distributions) and player moderation come in the next stage. This version collects the data and shows today and the last 14 days on the overview.
  - On the free plan the server sleeps after about 15 idle minutes. An event whose start passes while it sleeps starts when the first player opens the app.
    - A paid plan keeps it awake.
    - Turso is still needed, because a deploy wipes the disk on any plan.
  - Times in the admin are Israel time; the browser's date picker shows its own format.
  - Not checked on the owner's phone.
  - Events scheduled in 2.0.30 lived only on the wiped disk and are not carried over; they need scheduling again.
- **Verification:**
  - Typecheck passed.
  - 263 unit tests passed. New tests cover:
    - the key and the rate limit, and the activity log;
    - edit, early start, +10 minutes and removing a registrant;
    - the minimum number of real players and the hidden bot label;
    - a weekly series (Thursday 21:00, Israel time);
    - events, series and a running tournament surviving a restart on the same store;
    - live decide, replace with a bot, end now, and the per-event turn clock;
    - settings, banner expiry and maintenance;
    - new, returning and online counts, with only a digest stored.
  - Rooms e2e: all 11 tests passed.
    - The event test now drives the new admin: a wrong key, then a form with a quick time, 16 players and the bot label hidden; cancel.
    - New `room-e2e/admin.spec.ts`, on a server of its own:
      - an announcement reaches the lobby and can be put away;
      - maintenance hides the online buttons and the server answers 503;
      - switching spectating off hides the live games button, and undo restores it;
      - an event with unmarked bots shows no "BOT" to the player, and the owner replaces the player with a bot from the Live tab.
  - Main e2e: all 75 tests passed. The last admin-only style fix came after that run; it touches only the admin chunk.
  - Screenshots of every tab were checked in Hebrew and English at 390 and 1440 px, with the event form and the player's lobby with an announcement. They caught and fixed:
    - the game's global header, footer and nav styles leaking into the admin;
    - the event form's button below the screen on a phone;
    - the announcement card overflowing in RTL.
  - After the push, the deploys were checked:
    - Cloudflare serves the 2.0.31 bundle.
    - Render logged "Ratings are stored in Turso" and "Restored 0 events and 0 running tournaments" (the first boot with the mirror).
    - `/api/config` answers with every feature on.
    - `/api/admin/session` without a key answers 403.

## Events by appointment, bots in empty seats, two new card backs (2.0.30)

- **Card backs:**
  - Starlight and Phoenix were removed. The ten collectible backs merged from 2.0.29 stay.
  - Two neutral SVG designs, with no mythological imagery, replace them:
    - **Guilloche:** an engraved banknote rosette, silver on emerald, in a gold frame. It is earned with a three-day daily streak.
    - **Zellige:** a deep-blue tile mosaic of eight-point stars. It is earned by winning the Sapphire Cup.
  - The Phoenix Trophy event became the Sapphire Cup, with a mosaic emblem.
  - A player who had Phoenix or Starlight selected falls back to Classic.
- **No automatic events:**
  - The per-minute heats and `/api/club-event` are gone (`server/club-event.ts` was removed).
  - The lobby medallion appears only while an event is scheduled, running, or ended in the last six hours.
- **Hidden owner screen (`#admin`, `src/ui/EventAdmin.tsx`):**
  - It asks once for the key set on the server as `TOUCH_ADMIN_KEY` and keeps the key on that device only.
  - The owner picks the event (Midnight / Sapphire / Ivory), the start time and the size (8 or 16), and can cancel a scheduled event.
  - Without the key the server refuses every request: 403 for a wrong key, 503 if the key is not set.
- **Registration and draw (`server/events.ts`):**
  - Players register until the start; a registered player is not shown a group.
  - At the start the server reads each player's rating (1200 if they have none) and fills the empty seats with Hard bots. Bots get real-looking names, a 4-digit tag and a rating of 1300.
  - The draw then deals the players into groups of four in snake order by rating. Real players are spread over all the groups before bots fill in, so the groups' strength stays even.
  - An event nobody joined is cancelled.
- **Playing:**
  - The event runs on the tournament engine. Each group plays round by round; the top two advance.
  - The playoff:
    - 8 players: semifinals A1–B2 and B1–A2, then the final.
    - 16 players: quarterfinals A1–B2, B1–A2, C1–D2, D1–C2, then semifinals and the final.
  - A match with a real player opens a room with the usual turn clock.
  - A bot at a table plays its turn on the server with the Hard AI, after a short human-like pause.
  - A bot-against-bot match is decided by the server about half a minute later, by rating with a chance of an upset (and of a draw in the groups).
  - Leaving an event match returns to the event page.
  - A win against a bot does not count for the Aurora (online win) achievement.
- **Event screen:**
  - Built on server data.
  - Before the draw, the groups show empty seats ("Seat A1").
  - After the draw it shows real standings, with bots marked "BOT", and the 8 or 16 bracket with live markers.
  - "Play your match" takes the player to their table.
- **Limitations:**
  - Bot-against-bot results are simulated by rating, not played.
  - A bot never calls TOUCH on a human's illegal move.
  - Achievements stay on the device.
  - Not checked on the owner's phone.
  - The owner must set `TOUCH_ADMIN_KEY` in Render before the admin screen works.
- **Verification:**
  - Typecheck passed.
  - 252 unit tests passed. New tests cover:
    - the balanced draw and bot names;
    - the admin key, scheduling, cancelling, closing and the draw;
    - bots filling seats and bot matches resolving;
    - the 16-player bracket;
    - a bot acting only on its own turn.
  - All 75 e2e tests and all 9 rooms e2e tests passed. The event test was rewritten: the admin screen (wrong key refused, schedule, cancel), two players registering, the draw into different groups with six bots, and a win against a bot that returns to the event page.
  - Screenshots were checked at 390 px in English and Hebrew: the admin screen, registration with empty seats, and the drawn groups with the 16 bracket.

## Scheduled events, new card backs and the deck reveal (2.0.28)

- **Card backs:** there are now ten designs, drawn as SVG in `src/ui/backs.tsx`:
  - Existing: Classic blue, Jade, Onyx, Midnight Laurel.
  - New: Starlight, Crimson Crown, Art Deco, Aurora, Phoenix, Ivory & Emerald.
  - Every new back is earned:

    | Back | How it is earned |
    |---|---|
    | Crimson Crown | Beat Hard or stronger |
    | Starlight | A three-day daily streak |
    | Art Deco | Ten wins |
    | Aurora | Win a round against a real player online |
    | Phoenix | Win the Phoenix Trophy event |
    | Ivory & Emerald | Win the Ivory Classic event |

  - The opponent's cards keep a plain wine-red back.
  - Five new achievements (15 in all).
- **Deck reveal:** a newly earned back is revealed once, in the lobby. The card turns over from the TOUCH seal to the new back, with light rays and sparks. The player chooses "Use this deck" or "Later". The queue is stored in `touch-reveals-v1`.
- **Card back collection:** "My progress" has a card-back collection. Owned backs can be chosen there; locked ones show how to earn them.
- **Lobby medallion:** a round medallion under the daily medal. Its ring drains toward the next heat, with the time left in the middle and the event's glyph. It turns red in the last 10 seconds. On short landscape screens it stands beside the daily medal.
- **Event screen:** events take turns heat by heat: Midnight Cup, Phoenix Trophy, Ivory Classic. Each has its own colors, crest and prize deck. The screen has:
  - a stage stepper;
  - a large countdown ring with "Reserve my seat";
  - the prize deck;
  - two World Cup style group tables (P, W, D, L, Pts; the top two go through);
  - a playoff map: two semifinals, the final and the cup.

  The group stage and semifinals fill in during the first eight seconds of the heat, and then the player plays the final. The draw is deterministic per heat (`src/ui/eventPlan.ts`); only the final is played on the server.
- **Limitations:**
  - The seven other players are bots, and only the final is a real game.
  - Achievements and reveals are stored on this device only.
  - Not checked on the owner's phone.
- **Verification:**
  - Typecheck passed. 245 unit tests passed, including new tests for the event draw.
  - All 75 e2e tests passed. The win test now expects the Crimson Crown reward and the lobby reveal.
  - All 9 rooms e2e tests passed. The event test now goes through the medallion, the groups, the bracket and the champion screen. The match test now expects the Aurora reveal after an online win.
  - Screenshots were checked in English and Hebrew at 390 px, in landscape at 844×390, and at 1440 px.

## Owner's unlock for the hidden card backs (2.0.27)

- **Change:** tap "Game version" in Settings › About & privacy seven times, and the Jade and Onyx card backs open on this device. They are stored as gifts (`touch-gifts-v1`), and their achievements stay unearned. It works in the browser and in the Android app, but each keeps its own storage.
- **Verification:** 240 unit tests and all 75 e2e tests passed, including a new test for the unlock. Merged with the Midnight Cup work of another agent, which had also used 2.0.26. After the merge: 242 unit tests passed, 75 e2e tests passed, and 9 rooms e2e tests (`playwright.rooms.config.ts`, including the club event) passed.

## Wider tableau fans on the Mahogany room table (2.0.25)

- **Change:** on the photo table, each covered card in a tableau fan now shows 26% of the card width. Before, it was 20.5–23%. A fan may also reach up to 20 table units past its lane, toward the foundations frame, before it scrolls. Piles of up to 4 cards fit with no scrolling; longer piles scroll as before. The rank and suit over a covered card's corner are larger, to match the wider strip. Other tables are unchanged.
- **Verification:** compared screenshots at a 360 px width; every card of a 4-card pile is readable. Typecheck, 239 unit tests and all 74 e2e tests passed. Not checked on the owner's phone.

## Readable covered cards on the Mahogany room table (2.0.24)

- **Change:** on the photo table, a card covered by the next one in a tableau fan now shows a crisp rank and suit over its corner, on card-white stock and sized to the visible strip. Before, it showed only a thin strip of the artwork's own tiny corner index, which was hard to read on phones. Top cards and every other face still show the deck artwork exactly as drawn.
- **Test:** the e2e test for the Mahogany room artwork now expects the index on covered cards only.
- **Verification:** compared screenshots at a 360 px width before and after. The full e2e run had 73 passing; the one failure was this artwork test, which passed after the update. Not checked on the owner's phone.

## Online turn clock (2.0.23)

- **Rule:** at online tables (friend rooms, "Find a player", tournament matches), a player has one minute to start each turn. When time runs out, the turn passes to the opponent. After three turns in a row run out, the opponent wins the round (technical win). The rule is written in RULES.md.
- **Server:** the server holds the clock. It is stored in the table snapshot, so it survives a server restart, and the 1-second sweep enforces it. A skipped turn is not a repetition boundary, so two idle players cannot end the round in a draw. A technical win counts toward the score, ratings and tournaments like any other win. Set `TOUCH_TURN_MS` to shorten the clock for tests.
- **Client:** while the clock runs, the active player's seal (the round badge by the name) becomes a small round clock. Its gold ring drains over the minute, turns red in the last 10 seconds, and shows the seconds left in the middle. Below it is the count of turns that player let run out in a row, for example "1/3".
- **Test fix:** the e2e test "the computer's last placement is marked" failed sometimes since 2.0.21. Its fixture let the stronger Normal computer load the player's reserve or open a lane, which made a longer turn. The fixture now allows only the intended placement. The old AI passed 8 of 8 runs of this test. With the new AI and the fixed fixture it passed 6 of 6.
- **Verification:**
  - Typecheck passed. Unit tests passed, including new tests for the timeout, the technical win and the clock stopping on an action.
  - Checked by hand: a local rooms server with a 20-second clock and two browsers. The turn passed, the countdown and missed count showed on the plate, and in an earlier run the technical win screen appeared.

## Deeper Expert planning (2.0.22)

Expert plans up to 5 moves ahead before drawing (was 3). Positions already reached by a route that is no longer than the current one are skipped, and a limit of 40,000 positions per turn bounds the search. Hard vs Expert results (200 games, wins): depth 3 79–121, depth 4 79–120, depth 5 73–126 (max decision 304 ms), depth 7 73–126 (max decision 2.2 s). The gain stops at depth 5, so 5 was kept. The daily deal already plays against Expert. Verification: typecheck, 237 unit tests, build, and all 74 e2e tests passed.

## Stronger Hard and Expert computer, level and rating on the seat plate (2.0.21)

- **Planner:** before drawing, Hard and Expert search short sequences of tableau moves (Hard depth 2, used on 95% of turns; Expert depth 5, every turn). A sequence is kept when it improves the computer's standing: fewer of its reserve cards, more cards loaded onto the opponent, empty lanes, a playable reserve, or a foundation route. Loading the opponent weighs more than freeing space, so a planned move does not bury a loadable card. Normal plans one move on half of its turns. Easy is unchanged.
- **AI simulation** (`npm run simulate`, 200 games per pairing, wins):

  | Pairing | Before | After |
  |---|---|---|
  | Normal vs Hard | 63–60 | 53–144 |
  | Normal vs Expert | 38–139 | 45–154 |
  | Hard vs Expert | 38–139 | 79–121 |
  | Easy vs Normal | not run | 29–158 |

  Max decision time is about 600 ms. Games with Normal repeat positions more often (cycles rose); draws stayed low.
- **Plate notes:** the computer's seat plate shows its level after the seat status, for example "At table · Hard".
- **Online ratings:** at "Find a player" tables, the server reads both players' current ratings when the table opens, and sends them in the room update as `standings`. After each recorded round, `standings` holds the new ratings. Both plates show the tier and rating. A player still in the first five games shows the rating only.
- **Not verified:** the online plates were not tested in a browser against the live server. Unit tests cover the server side.
- **Verification:** typecheck passed. 237 unit tests passed, including new AI and rated-table tests. The build passed. The full e2e suite had 71 passing and 3 failing. Two of those failures came from the new note text; after moving the note out of the name, those two tests passed. The third passed on rerun.

## Gameplay turn announcements

Seat plates identify the active player throughout regular play. Turn updates stay accessible without flashing below the seats. Build and turn-transfer browser regression passed.

## TOUCH button artwork

Five selectable button skins share transparent artwork between Table & cards and gameplay. Golden ace is the default. All five are open for this preview.
The revised ace and coin use smooth gold faces based on the green reference sheet. Production build and skin selection browser test passed.

## Matchmaking self-pair regression

Cancelling Quick Match and immediately reopening it previously created a second token while the first token remained queued for four seconds, allowing both searches from one device to pair. Quick Match now keeps one device token across cancellations. The server also refuses to pair a new token with a queued search carrying the same player identity, covering clients upgrading from the earlier behavior. Seven room tests include this regression.

## Anonymous player identity

Quick Match asks a first-time player for a display name, stores it on that device and adds a four-digit identifier. Both identities are stored with the authoritative room and the opponent's `Name#1234` label appears on their seat and in the turn status. Older clients receive a generated Player identity. Server validation limits normalized names to 20 characters and rejects control characters. Six room tests, strict TypeScript, both production builds and a real two-browser match with Gil and Dana passed.

## Event-driven room synchronization and sustained load

Online seats now hold a server request for up to 15 seconds and receive the next room revision immediately when a join, move or disconnect result changes the board. The request also serves as the presence heartbeat. Older deployed clients continue to receive short polling responses through the same endpoint. A local integration check passed join notification, authenticated seat rejection and the 15-second idle heartbeat.

The deployed Render service sustained 250 simulated players in 125 rooms for 10 minutes. Five independent load-generator processes completed 34,552 successful requests and 2,374 state-changing moves with zero reported errors. A separate probe made 970 requests during the 250-player interval with 113 ms median and 144 ms p95 latency. One generator shard measured 122 ms median and 218 ms p95 opponent-delivery latency. These are client-observed end-to-end results from one run, not a capacity guarantee or a measurement of server CPU and memory.

Online room presence uses authenticated polls with a 90-second reconnect grace. A timeout awards the remaining seat the win. Only that seat keeps a forfeited room alive. Empty rooms expire after 90 seconds; admission limit increased to 1,000 rooms. Five room tests passed, including timeout and reclamation with a simulated clock. Typecheck and server build passed. The cap is not a measured throughput figure.

Android 2.0.9 opens the Pages frontend and uses Render for room requests. Card art warms and decodes during lobby time, and the reveal no longer fades from zero opacity. Four focused Chromium tests passed. A production lobby-to-game check found all ten opening faces ready after warmup. Client/server builds and APK signature verification passed. Physical Android and concurrent-player capacity were not tested.

Lobby actions now place the tagline above matchmaking, with a full-width friend invitation and two secondary buttons. The production build and the focused portrait, landscape and desktop lobby viewport test passed in Chromium.

- [x] Milestone 1 v2 engine and automated tests
- [x] Milestone 2 premium UI and local play
- [x] Milestone 3 AI and seeded simulation (with documented caps and uncertainty)

## 2026-11-30 — Milestone 1

The engine is based on the v2 specification revision `d8b3952`. It covers seeded setup, atomic moves and witnessed chain transfers, the reserve draw gate, drawn-card turns, shortest public foundation routes, and actor-specific TOUCH submission, rollback and transfer. Round results cover wins, provisional repetition draws and unresolved setup.

- `npm test` passed 30 tests across two files. Initial verification exposed two incorrect fixture expectations and an ES2023 method incompatible with the ES2022 target. These were corrected before the final run.
- `npm run build` passed the strict TypeScript check.
- `npm run bench` completed. Timings are from one run in the development environment. Crowded cases used 11 measured iterations after warmup.

| Search case | Result | Expanded positions | Timing |
| --- | --- | ---: | --- |
| 32 seeded openings | 20 found, 12 no route | Up to 32 | 17.09 ms total |
| Crowded board requiring opponent loading | Found, cost 2 | 2 | 0.28 ms median, 0.70 ms max |
| Crowded 36-card board, foundation | Unknown at default cap | 10,000 | 315.82 ms median, 444.33 ms max |
| Same board, reduced cap | Unknown | 32 | 1.22 ms median, 1.84 ms max |
| Same board, two-card chain | Found, cost 3 | 8 | 0.26 ms median, 0.35 ms max |

An unknown result leaves a submitted proof unresolved and spends no allowance. The caller can retry with a different budget. The crowded case demonstrates why later interactive callers need to schedule large searches outside the interaction path. Serialization is deferred.

## Provisional edge policies

- A tied deal that exhausts stock yields an explicit unresolved setup with its current piles. The engine assigns no winner.
- A blocked player may explicitly pass with empty stock and waste, no drawn card, no directly playable reserve and an exhaustively absent public foundation route. The default repetition policy draws on the third identical stable turn boundary, including active player and wrong-call counts. Callers can change or disable the threshold. This policy does not establish that every reachable line is blocked.
- Chain witnesses use atomic tableau placements. They may temporarily rearrange other tableau cards if the exact intended final layout is restored. Structurally possible Ace placements remain challengeable in live play.
- The engine accepts a disputed live-action index during the turn. By default it uses the latest route segment. A live segment that already completed or can still complete a public shortest route at the same cost defeats a challenge. An incomplete submission counts as a wrong call. A budget cutoff leaves the proof pending.
- The drawn phase tests foundation placement by the drawn card itself. Discard immediately changes the active player. A discard that bypasses a drawn-card foundation stays challengeable until the new active player makes an accepted action. Ordinary discards create no such window.
- Correct proof rolls back from the disputed decision through the interruption. A violating draw at the end of the disputed segment goes to waste, including after recycling or later placement. Other actions in the rolled-back suffix are restored with their piles; a player may remember a card from a later undone reveal. Proof shows only the public baseline and stops at a concealed reserve reveal. An authoritative replay can reveal a reserve successor only after proof retention.
- Exact proof controls, concealed-reveal interactions, pass eligibility and the repetition threshold remain open for owner confirmation.

The local checkpoint is titled `Implement TOUCH v2 deterministic engine`. The next milestone requires a separate task.

## Milestone 2 — local two-player table

Built on checkpoint `17e3259`. The engine and its original 30 tests are unchanged. The React table renders the worker's public board with fixed seats, eight shared tableau lanes, eight foundations and three personal piles per seat. A drawn card rests temporarily above its stock. Original SVG faces and backs support mouse, touch and keyboard play. Selecting the first card of a chain submits its requested transfer to the engine. Long fans have a separate scroll control on narrow screens.

The opponent can interrupt with **Call TOUCH**, change the disputed move, reset the demonstration, move individual cards and submit. The worker retains the interruption snapshot. Proof uses the disputed player's permissions and shows a card back if moving a reserve card uncovers a concealed successor. The interface reports the engine's decision and remaining allowances. An unresolved search retains the exact demonstration and doubles the budget on retry. Restart and rematch terminate the previous worker.

### Verification

| Check | Observed result |
| --- | --- |
| Vitest | 32 passed across three files, including 30 engine and two session tests |
| Browser interactions | 13 passed in 24.5 seconds in Chromium 156 |
| Strict TypeScript and production build | Passed for application, worker, tests and configuration. Vite emitted a separate 14.04 kB worker |
| Production smoke check | The shared browser moved a spade ace from tableau to foundation. A separate production check opened the rules and restarted the table with eight tableau lanes, eight foundations, one worker and zero page errors |
| Rendered layout | Inspected opening and crowded states at 1440×900, 1920×1080, 360×800, 390×844 and 844×390. Each fit the viewport. The crowded fixture uses all 104 cards, including a 12-card lane. Geometry checks covered column separation and exposed card visibility |
| Input and adjudication | Exercised mouse chain drag, invalid placement, touch drag and tap, keyboard discard, reserve gate, recycling, opponent loading, turn transfer, correct and incorrect proof, reset, retention, rollback, counterchallenge, unresolved retry, cancellation, win, draw and rematch |

Initial verification exposed duplicate React keys in the shared rows, missing Node declarations when type-checking the browser suite, and Chromium suppressing a tap immediately after a drag. The final run includes the fixes. Visual inspection led to scroll controls for crowded portrait lanes and a side control area that keeps the landscape board visible.

### Performance and limits

A benchmark run covered 32 seeded openings in 32.05 ms. The crowded 36-card foundation search reached its 10,000-position budget in 549.76 ms median (845.29 ms maximum over 11 samples). The crowded two-card transfer took 0.22 ms median. These are engine timings on the development machine. Worker searches release the browser's main thread for input and rendering. Drag previews move by CSS transform, and card animations honor reduced motion.

Mobile checks used emulated viewports and touch input in Chromium. Physical devices, Safari and Firefox remain unverified. Rounds are held in memory. Provisional engine policies documented above still apply. Milestone 3 results follow.

[Initial board](docs/screenshots/desktop.png) · [Crowded board](docs/screenshots/crowded.png) · [Mobile](docs/screenshots/mobile.png) · [Proof](docs/screenshots/proof.png)

## GitHub Pages workflow

The development branch builds for `/TOUCH/` and shows its short Git revision in the header. Local verification passed all 32 unit and integration tests, all 13 browser tests, strict TypeScript and the production build. The production smoke test loaded the board, stylesheet and worker under the project path and matched the displayed revision. The initial request to enable Pages for this private repository returned HTTP 403, `Resource not accessible by integration`. A live deployment is verified separately from these local checks.

## Milestone 2.5 — placement QA and visual upgrade

### Placement investigation

On the previous build, select 9♣ and click the felt inside the 10♦ tableau lane, or select J♣ and click the Q♦ lane. Both legitimate placements stayed at the source. The click handler only inspected buttons, whereas the drag handler also recognized tableau lanes. Another discrepancy arose when dropping a card grabbed by its top edge: most of its face could cover the destination while the pointer was still in the gutter. The release handler looked only at the pointer. Both behaviors depend on aim and layout. The owner's precise original gesture and board are unavailable.

Click resolution now recognizes the same lane as dragging and excludes the scroll control. A drop directly on a card uses that card's slot. In the gutter, the center of the carried card can identify the destination. Both interactions send the selected source, count and destination to the same worker. The engine still selects the exposed end, enforces the phase and checks chain feasibility. Unsuccessful drags return in viewport space so the lane no longer crops the travelling face.

### Rules audit and regression coverage

- The structural matrix checks every ordered pair of distinct card IDs (104 × 103), independently deriving rank, suit and color. For each pair it checks tableau, reserve and drawn sources against seven destinations, including illegal personal targets. These isolated predicates complement the existing seeded conservation and live transition tests.
- Compared the setup, starting tie, turn, reserve gate, exposed source, opponent loading, foundation, chain witness, victory and repetition behavior with RULES.md and the engine tests. The existing TOUCH tests cover shortest routes, equal prefixes, wrong calls, restoration, actor-specific retention, counterchallenge, and inconclusive searches. The provisional policies above still apply.
- Browser regressions exercise the reported nine and jack placements by click and drag. A touch reserve placement followed by a keyboard draw and placement checks worker replies across phases. Existing tests exercise same-device touch drag, chain selection, proof, illegal moves and rollback. No gameplay rule or engine code changed.

### Visual review

All 52 faces now use a traditional illustrated deck, including twelve distinct double-ended court portraits. The [asset notice](src/ui/deck/NOTICE.md) records provenance and licensing. The two backs have original engine-turned rosettes. The surface uses a tiled fiber texture, a dark rail and a stitched edge. The redesign also updates foundation marks, seat medallions, the proof controls, lift and flip motion and the round-result panel. After visual inspection, the felt contrast was reduced and the portrait card size increased. The scrollable fans preserve the final exposed face.

Opening and crowded captures use the same seeded opening and the same 104-card fixture on each side of the comparison. Each strip shows desktop, portrait and landscape, left to right.

| State | Previous | Updated |
| --- | --- | --- |
| Opening | [Before](docs/screenshots/qa/before-opening.jpg) | [After](docs/screenshots/qa/after-opening.jpg) |
| Crowded | [Before](docs/screenshots/qa/before-crowded.jpg) | [After](docs/screenshots/qa/after-crowded.jpg) |

### Executed checks

136 Vitest tests and 16 Chromium browser tests passed. Strict TypeScript, the Vite production build and the project-path smoke check passed. Geometry, image decoding, visible fan ends and both page dimensions were checked at 1440×900, 1920×1080, 360×800, 390×844 and 844×390. An intermediate run hit random deals after development-server reloads; the fixture interceptor now also matches Vite's timestamped entry URLs. Physical touch hardware, Safari and Firefox remain unverified.

## Milestone 3 — computer opponent and seeded simulation

The startup lobby now offers local two-player or computer play. Computer difficulty, move delay and layout preference are configurable. The game session remains in the table worker; AI decisions and TOUCH assessments use public positions only. Easy, Normal, Hard and Expert use distinct strategy weights, proof depths and default search budgets (10,000, 12,000, 15,000 and 20,000 expanded positions). An inconclusive AI turn or challenge pauses without applying a fallback or spending a TOUCH allowance and can be retried with a larger budget, capped at 100,000 per request.

### Verification

| Check | Observed result |
| --- | --- |
| Vitest | 158 passed across five files |
| Browser interactions | 22 passed in Chromium, including mode selection, all five board viewports, a complete computer turn, interrupting a computer turn, and retrying an inconclusive TOUCH search |
| Strict TypeScript and production build | Passed with Node 26.13.1 |
| Production path | `/TOUCH/` loaded the app and `table.worker-BvQFIWIf.js` (HTTP 200). A computer round completed a human draw/discard and computer turn with zero browser console errors |
| Lobby layout | Visually inspected at 1036×502, 390×844 and 844×390. Board geometry tests cover opening and crowded states at 1440×900, 1920×1080, 360×800, 390×844 and 844×390 |

The machine has Node 26.13.1 rather than the project's supported Node 22/24, so those versions remain unverified. Playwright's browser download failed certificate validation; the full browser suite passed using the installed Chrome selected by `TOUCH_CHROMIUM`.

### AI simulation

Ran four 25-game seeded batches with a 10,000-position search budget and a 1,200-action cap:

| North vs South | North wins | South wins | Draws | Incomplete | Mean decision (ms) | Max decision (ms) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Easy vs Normal (seeds 1–25) | 9 | 9 | 6 | 1 cap | 1.47 | 1,025.81 |
| Normal vs Hard (seeds 26–50) | 10 | 6 | 8 | 1 cap | 1.21 | 487.86 |
| Hard vs Expert (seeds 51–75) | 6 | 9 | 9 | 1 unknown | 2.97 | 2,388.77 |
| Expert vs Easy (seeds 76–100) | 11 | 5 | 6 | 3 unknown | 1.43 | 1,299.38 |

Overall, 94/100 games ended: 65 wins and 29 draws. Six remained incomplete: two reached the action cap and four stopped on an inconclusive search. There were zero invalid attempts, 1,846 repeated-public-position observations, and no TOUCH calls in these AI-vs-AI runs. Separate session and browser tests cover correct AI challenges and inconclusive challenge retries. The 29 draws use the engine's provisional repetition policy; they are not proof of true stalemate. Draw detection thresholds and other provisional edge policies remain subject to owner confirmation.

The maximum measured decision latency was 2,388.77 ms at the 10,000-position budget. The worker keeps the browser UI responsive, but a synchronous search cannot be interrupted until it returns; a queued user action is then handled and the stale plan is discarded. Physical devices, Safari and Firefox remain unverified. No push or deployment was performed.

## Table appearance and foundation layout

The table settings now offer emerald, navy, burgundy and slate for the current visit, without restarting the round. The rail and lighting are more restrained, the two card backs use new geometric artwork, and the eight foundations form two horizontal rows of four. Existing illustrated card faces remain in use. Narrow screens use smaller cards and scrollable tableau fans to keep all piles accessible.

Verification on Node 26.13.1: eight session tests passed, the strict TypeScript check and production build passed, and 14 targeted Chromium browser tests passed, including color changes, play inputs and proof interactions. Opening and crowded boards were inspected at 1440×900, 1920×1080, 360×800, 390×844 and 844×390; the four colors were also inspected at 390×844. Initial desktop and landscape height overflow was corrected before the final run. Node 22/24, physical devices, Safari and Firefox were not tested.

## 2026-12-01 — Computer UX and Expert strategy

Computer TOUCH proofs now pause for review, advance one atomic move at a time, and can be replayed before the player accepts and continues. Table actions are grouped under a compact menu; desktop card sizing and button states were adjusted for visibility and fit. Expert considers useful public tableau loads that can open its reserve or create a next move, while retaining shortest-foundation-route priority and avoiding loads without useful continuation.

### Verification

| Check | Observed result |
| --- | --- |
| Vitest | 164 passed across five files |
| Browser interactions | 32 passed in Chromium, including proof replay/manual pacing, recovery after an inconclusive proof, and control fit at 1366×768, 1440×900, 1280×720, 360×800, 390×844 and 844×390 |
| Strict TypeScript and production build | Passed |
| Runtime | Node 26.13.1; the project-supported Node 22/24 versions were not tested |

Focused AI tests cover useful and unhelpful Expert loads, protection against opening a blocked opponent's reserve, and preservation of shortest-route priority. No new multi-game AI simulation or physical-device, Safari or Firefox test was run for this change.

## 2026-12-01 — Auto-select drawn card

When a player draws or turns over a card, the 2D table selects it automatically so it can be placed or discarded immediately. The in-game move instructions describe this behavior.

### Verification

| Check | Observed result |
| --- | --- |
| Focused browser tests | 2 passed, covering automatic selection and direct keyboard play/discard after drawing |
| Strict TypeScript and production build | Passed on Node 26.13.1 |
| Browser runtime | Targeted tests passed using installed Chrome via `TOUCH_CHROMIUM` |

## 2026-12-01 — Restored 2D table

Removed the 3D renderer, settings, dependencies, and browser suite after usability review. The previous 2D table is the only renderer; automatic selection of a drawn card remains.

### Verification

| Check | Observed result |
| --- | --- |
| Vitest | 164 passed across five files |
| Browser interactions | 32 passed in Chrome, including desktop, portrait, and landscape layouts |
| Strict TypeScript and production build | Passed on Node 26.13.1 |
| GitHub Pages | Commit `b37accc` passed the Node 22 workflow and deployed; `/TOUCH/`, app bundle, and worker returned HTTP 200 |

Physical-device layout checks, Safari, and Firefox remain unverified.

## 2026-12-01 — Card loading and lobby/settings refresh

Card faces show a rank-and-suit placeholder immediately, then fade in their illustrated SVG after it loads. If artwork fails, the placeholder stays visible and the failure is logged. Images are still requested on demand; nothing is preloaded. The 52 face assets total about 5,174 KiB, with the largest about 743 KiB, so slow connections can still take time to show the full illustration.

The start screen and table settings now use a cleaner, responsive layout. Table colors are selected with labeled swatches; existing game modes, difficulty, delay, layout, and color behavior are preserved.

### Verification

| Check | Observed result |
| --- | --- |
| Vitest | 164 passed across five files |
| Browser interactions | 35 passed in Chrome, including delayed and failed card artwork, all four lobby viewports, table color changes, and existing gameplay interactions |
| Strict TypeScript and production build | Passed with Node 26.13.1 |
| Rendered UI | Inspected at 1440×900, 360×800, 390×844, and 844×390; the settings dialog fits portrait screens and remains scrollable in compact landscape |
| Runtime limitations | Physical devices, Safari, and Firefox remain unverified. The root dependency restore was blocked because the active local preview held `esbuild.exe`; validation ran in an isolated copy and left the preview running. |

## 2026-12-01 — Computer-only lobby redesign

The normal start screen now offers only a computer match; the local-play choice and game-mode selector were removed. The lobby was redesigned with a two-panel strategy-game layout, custom card illustration, difficulty buttons, and a move-delay control. Seeded local sessions remain available only to the browser-test fixture so existing interaction tests can exercise both seats without an automated turn.

### Verification

| Check | Observed result |
| --- | --- |
| Vitest | 164 passed across five files |
| Browser interactions | 35 passed in Chrome, including computer-only startup, difficulty selection, all four lobby viewports, and existing gameplay interactions |
| Strict TypeScript and production build | Passed with Node 26.13.1 |
| Rendered lobby | Inspected at 1440×900, 360×800, 390×844, and 844×390; the page fits each viewport without scrolling |
| Runtime limitations | Node 22/24, physical devices, Safari, and Firefox remain unverified. Dependencies and checks ran in an isolated copy because the active preview holds the workspace's `esbuild.exe`. |

## Hebrew interface and lobby release

The new computer lobby supports English and Hebrew, with a persistent language preference that can also be changed in table settings during play. The production smoke test now locates the current lobby heading before dealing. During a delayed card-art request, the large center mark now shows the actual rank instead of a lone suit pip. The image and readiness state are keyed to the asset to avoid reusing another face during a transition.

Local verification passed 164 unit/integration tests, strict TypeScript and the production build and smoke check. Browser tests exercised the delayed nine of clubs and switching languages mid-game. The first language test exposed an ambiguous accessible name on the selector. Both targeted tests passed after adding the explicit localized label.

## Player names, active turn and Android package

The two seats are Me and Partner (אני and שותף). The active seat has a high-contrast outline and a persistent turn banner. During a TOUCH proof the outline follows the challenger. The Android launcher bundles the same Vite production assets and dedicated worker under a local HTTPS origin. Its manifest requests no permissions. Engine and integration suite: 164 passed. The Android package was compiled against platform 35.

The signed 2.0.1 APK contains build 94dbcea. All 34 bundled production files matched the tested build byte for byte. The production smoke test loaded the board, styles and worker; Android SDK tools verified APK v2/v3 signing, API 26 minimum and the launcher activity. All 37 Chromium interaction tests passed. Physical Android installation has not been tested here.

Android 2.0.2 hides the status and navigation bars on launch and focus return, supports temporary edge-swipe navigation and keeps content clear of display cutouts. Verified the signed package, increased version code, matching update certificate and all 34 unchanged game assets. System bar behavior has not been verified on a physical Android device.

Android 2.0.3 opens the hosted room service so Play with a friend works inside the APK. If the initial network load fails, it falls back to the bundled solo table.

Android 2.0.4 opens the native Android share sheet for room invitations instead of using the clipboard fallback.

## Guided tutorial

The lobby and table menu open a nine-step guided lesson in English and Hebrew. Demonstration states animate a black six onto a red seven, a suited card onto its foundation, a mandatory reserve ace, and a stock draw followed by a legal placement. The explanation panel moves above or below the highlighted target so the relevant piles remain visible. Previous, next and skip controls remain available.

## Private two-player rooms

The local room server now creates private invitation links, assigns two stable seats, authoritatively validates moves, persists rounds and TOUCH interruption state in SQLite, and restores clients after a disconnect. Concealed cards and the full audit history remain on the server. Focused verification passed with 2 server tests, strict TypeScript checking, and one two-browser flow covering invitation, room capacity, synchronized play and reconnect. Public hosting is still pending provider selection.

## Random online matchmaking

The shared room service now has a persistent first-in matchmaking queue. Quick Match pairs the next distinct browser into the same authoritative room, assigns stable seats and starts the existing synchronized game automatically. Private invitation rooms remain available. GitHub Pages uses the Render room API with an origin-restricted CORS policy, so the website and Android-hosted version expose the same online choices. The opening tagline now has a higher-contrast treatment.

Verification passed 168 Vitest tests, including stable-seat and abandoned-search matchmaking regressions, strict TypeScript checking, the server bundle and production build. A local HTTP check paired two independent tokens into the same room and verified the GitHub Pages CORS preflight. Public Render deployment and physical two-device play remain to be verified after deployment.

## Opening deal sequence

Each side is dealt in turn from a visible face-down pack in that player's back color (navy for seat 0, burgundy for seat 1) placed on the player's waste slot: four cards to that player's tableau lanes, then the reserve (13 cards, or more after opening tie-breaks) with the last card turned face up, then the remaining pack slides onto the stock slot. The pack thins as cards leave. The deal now also runs after opening tie-breaks (previously it was skipped whenever a reserve did not hold exactly 13 cards). Computer moves wait until the deal finishes, the table no longer flashes empty when the animation layer is removed, and deal-layer clones carry no card or slot identifiers. Reduced motion still skips the animation.

Verification: 171 Vitest tests, strict TypeScript, production build and all 38 Chromium end-to-end tests passed. Frame captures at 1440x900 and 390x844 confirmed the sequence, both back colors and that the computer starts only after the deal. The deal was not checked on a physical device or in the Android package.

## Automated Android releases

`.github/workflows/android.yml` builds, signs and publishes the APK on every non-documentation push to `touch/v2-milestone-1` and on manual dispatch. Version code is 9 + the workflow run number (name 2.0.<code>), package `io.github.gilmilberg1.touch` is unchanged, and signing uses the existing key from four Actions secrets. The job stops before publishing unless `apksigner` verifies the APK and its certificate SHA-256 equals the 2.0.9 certificate (`2893879b…59f7da8`, read from the 2.0.9 APK's v1 signature). Releases are tagged `android-v2.0.<code>`; the permanent download link is `https://github.com/gilmilberg1/TOUCH/releases/latest/download/TOUCH.apk`. The lobby shows a Download for Android link (hidden inside the app), the README links there, the bundled `public/downloads/TOUCH.apk` snapshot was removed and a Pages 404 page redirects the old download address.

Local verification before the first run: 171 Vitest tests, strict TypeScript, production build, Pages smoke check and 38 Chromium end-to-end tests passed; the lobby link was checked at 390x844 and 1440x900 and is absent when the Android bridge is present.

First workflow run (Actions run 46969441600, commit ee359a3) succeeded and published release `android-v2.0.10` (version code 10, package unchanged). `apksigner` verified v2 and v3 signatures with one signer and certificate SHA-256 `2893879bdf942f9c5130d6138eb8a1934d3b7c946333934cc328af67d59f7da8`, identical to 2.0.9. The permanent link was downloaded afterwards: the file matched the workflow's SHA-256 (`4f05a43c…ebd9c7`), its v1 certificate fingerprint matched 2.0.9 when read with OpenSSL, and its bundled game is build ee359a3 with the new opening deal. The Pages deployment of the same commit succeeded. Installation over 2.0.9 on a physical device has not been tested here.

## Wood table skin

Table settings offer a fifth table color, Wood: a procedurally generated, seamlessly tiling mahogany texture (`src/ui/wood.webp`) under a warm central light and dark vignette, a softly blurred crop of the opening illustration's room and opponent beyond the far edge (`src/ui/room.webp`), a gold frame around the foundations, deeper card shadows and warm header and footer controls. Emerald remains the default. Online rooms and the tutorial still use Emerald, and dialogs keep their green styling. Verification: strict TypeScript, 171 Vitest tests, production build and 38 Chromium end-to-end tests passed; screenshots were inspected at 1440x900, 390x844 and 844x390. Not checked on a physical device.

Presentation effects were reverted after a phone recording showed no meaningful impact: the intro felt weak, dragging felt worse, tilt lighting was not noticeable on the Emerald table, and small stray dots appeared on Android WebView (not reproduced in desktop Chromium; cause unconfirmed). The opening deal and the Wood skin remain.

## Card-table frame

Every table color now sits inside a polished mahogany rail with rounded corners, a top-lit raised edge, a brass inlay at the playing surface, the rail's shadow on the felt, a warm central lamp pool and a drop shadow under the table; Wood uses a darker ebony-toned rail. Short desktop and landscape screens use a slimmer rail and slightly smaller minimum card size so the controls stay on screen. Fit checked at 1440x900, 1280x720, 1366x768, 1920x1080, 390x844, 360x800 and 844x390 with no overflow; 800x360 still overflows by 7px (11px before this change). Verification: 171 Vitest tests, production build and 38 Chromium end-to-end tests passed. Not checked on a physical device.

## Mahogany & Brass design language

One static design language now covers the whole table, built from shared CSS tokens (brass, ivory, ink, mahogany) and the already bundled Instrument Serif and Instrument Sans fonts (the in-game `:root` previously named an unloaded font). Buttons have two tiers: brass for the primary action (Call TOUCH, Rematch, Done) and mahogany with a brass edge for the rest. Header and footer are dark wood with brass rules. Seats are recessed trays with a brass nameplate and brass coin tokens for TOUCH calls. Empty places are dashed brass outlines, and the foundation block has a brass frame on every table color. The room around the table is a dim, warm space using the existing blurred room image. Cards share one soft shadow, and the card back was redrawn in the existing inline SVG (interlocking-circle guilloche, double brass frame, corner pips, oval T medallion; blue for the player, burgundy for the partner). The Table menu, game settings and lobby settings sheet are an ivory card in a mahogany frame, with pill segmented controls and ringed color swatches. The result screen is a small framed card table. The language select in settings now shows its value; it used to render empty. No new animations, assets or dependencies.

Verification: 171 Vitest tests, strict TypeScript production build and 38 Chromium end-to-end tests passed. Screenshots were inspected for game (Emerald, Wood, Navy at 390x844, 1440x900, 844x390), Table menu, settings (including Hebrew), result screen and lobby. The fit check matches the previous state: no overflow at 1440x900, 1280x720, 1366x768, 1920x1080, 390x844, 360x800 or 844x390, and 800x360 still overflows by 7px. Not checked on a physical device.

## Hands-on tutorial

The guided tutorial is now interactive. Its ten lessons live in `src/ui/lessons.ts`; each task lesson runs a real local `Session` on the main thread, spotlights its targets and waits until the player's own move completes it. The lessons cover tableau building, foundations, the reserve-first rule (a premature draw shows the engine's refusal), drawing and playing, discarding, loading the partner, and a full TOUCH call with a demonstrated proof. Each completed lesson shows praise, and the player can retry a lesson. The lesson card uses the ivory menu-card design and moves to whichever screen edge covers less of the targets. The final lesson goes straight into a game against the computer. Until the tutorial has been finished or skipped once, the lobby marks Learn to play with a "New? Start here" badge. All strings are in Hebrew too.

Verification:
- 180 Vitest tests passed, including new lesson tests: every task lesson is incomplete at the start and completes with its scripted solution, the reserve lesson refuses an early draw, and the TOUCH lesson guards ordinary moves.
- Production build passed.
- 38 Chromium end-to-end tests passed. The old tutorial test was replaced by one that plays all lessons through the UI.
- Screenshots of every lesson were inspected at 390x844 (English and Hebrew) and 1440x900.

Not checked on a physical device.

## Resume, records and the daily deal

Games against the computer now persist locally (`src/ui/progress.ts`). The worker attaches the full round to each reply while no TOUCH dispute is open. The page saves it under `touch-saved-game-v1` with the difficulty and elapsed time, and the lobby offers "Continue your game" after a reload or after leaving to the menu. Finished games are recorded per difficulty: games, wins, draws, current and best streak, best winning time. The result screen celebrates a new personal best and win streaks and shows the record for the difficulty, and the lobby shows the overall record. A Daily deal deals the same date-seeded round to everyone, played at Normal. Only the first finished attempt each day counts toward a day streak, and the lobby shows whether today's deal is done and the live streak. Everything is local; no account or server is involved.

Verification:
- 184 Vitest tests passed, with new progress tests for save and restore, corrupt saves, records and streaks, daily seeds and day streaks.
- Production build passed.
- 39 Chromium end-to-end tests passed. A new test reloads mid-game, resumes the same cards and opens the daily deal.
- Lobby screenshots were inspected in English and Hebrew.

Not checked on a physical device.

## Sound and vibration

`src/ui/sound.ts` synthesizes quiet table sounds with Web Audio; there are no audio files. The sounds are a soft card slap for moves, a lighter one for draws, a low thud for a refused move, a two-note chime for TOUCH, a rising arpeggio for a win and a falling pair for a loss. Short vibrations accompany them. The Android app vibrates through a new `TouchAndroid.vibrate` bridge and declares the normal `VIBRATE` permission. Browsers use the Vibration API where it exists. Settings have a "Sound & vibration" On/Off switch, saved with the other preferences. The bridge also gained `shareText` for sharing results. Verification: 185 Vitest tests passed, including cue selection. The production build and 39 Chromium end-to-end tests passed, with no console errors. The Java change was checked for syntax only here, since no Android SDK is available; the release workflow compiles it. The sounds were not listened to here, and vibration was not tried on a device.

## Sharing and link previews

The result screen offers Share after a win against the computer or after any daily deal. It sends a short text with the time, difficulty or daily streak, a personal-best note and the game link. The Android app uses the native share sheet through `TouchAndroid.shareText`, browsers use the Web Share API, and otherwise the text is copied to the clipboard ("Copied"). Hebrew players get Hebrew text. `index.html` now has a proper title, a description, Open Graph and Twitter card tags with a 1200x630 preview image (`public/og.jpg`), and an Apple touch icon. Icons are also provided at 192 and 512 px (`public/`). The images were rendered in code from the existing table illustration and the brass spade coin.

Verification:
- 185 Vitest tests and the production build passed.
- 40 Chromium end-to-end tests passed. A new test wins a resumed Hard game and checks the best-time badge, the record, the exact copied share text and that the save is cleared.
- The result screen and preview image were inspected.

Not checked: the native share sheet on a device and real link unfurls in messaging apps.

## Store readiness

- `public/privacy.html` is a bilingual (English and Hebrew) privacy policy that matches the code. Local data stays on the device. Online rooms keep the chosen display name, tag, hashed seat key and game position until expiry, about 24 hours at most. The Android app uses the Internet and Vibration permissions. There are no ads, analytics or tracking. The lobby footer links to it. The Android app now opens other https pages, such as the privacy policy, in the device browser instead of ignoring them.
- `docs/store/LISTING.md` holds the Google Play name, short and full descriptions in English and Hebrew, category, data-safety answers, content-rating notes and a pre-submission checklist. `docs/store/` also has the 512 px icon, a 1024x500 feature graphic and twelve 1080x1920 captioned screenshots (six per language), rendered from the real game.
- `android/bundle.sh` builds an Android App Bundle: protobuf resources, the bundletool module layout and validation. The release workflow runs it after publishing the APK, signs the bundle with the existing key, checks the certificate and attaches `TOUCH.aab` to the release. This step is `continue-on-error` so it can never block the APK.
- The Sound & vibration switch in settings got a wider segmented control.

Verification:
- 185 Vitest tests, the production build (which ships `privacy.html`) and 40 Chromium end-to-end tests passed.
- The Java change was syntax-checked only.
- The AAB step could not run here: Google's Android tool downloads are blocked in this environment. Its first CI run is unverified.

## Daily medallion and shared daily leaderboard

- The wide "Daily deal" lobby button became a round brass medallion at the side of the lobby (top right in English, top left in Hebrew). It shows ◆ until today's deal is played and ✓ after. A small badge shows the live day streak. It glows softly until played, with no glow when reduced motion is requested.
- Tapping it opens a daily sheet with today's status (time, rank, streak), a "Play today's deal" button and the shared leaderboard: today's 20 fastest wins and the number of players. The player's own row is highlighted, and it is added below the list when it falls outside the top 20.
- New server module `server/daily.ts`, on the existing Render server and sqlite database:
  - `GET /api/daily/<date>` returns the board.
  - `POST /api/daily/<date>` submits a result. It takes the player's existing random match token as a Bearer key, which the server stores only hashed.
  - Only the first result per player and date is stored.
  - Dates must be within one day of the server's UTC date.
  - Times must be whole seconds, from 20 seconds to 6 hours.
  - Names follow the same rules as matchmaking.
  - Results older than about 30 days are deleted.
- When a daily game ends, the result is submitted automatically if the player already has a display name. Without one, the sheet asks for a name. Daily result screens have a Leaderboard button.
- The privacy policy (English and Hebrew) and the store data-safety notes now describe the leaderboard data.

Limitation: times are reported by the client. The server enforces bounds and one entry per player key, but a determined player could submit a fake time or clear their key and submit again.

Verification:
- 187 Vitest tests passed, including 2 new leaderboard tests for ranking, first-result-only, validation and the date window. Typecheck and the production build passed.
- 40 Chromium end-to-end tests passed. The daily test now opens the medallion sheet, checks a mocked board and starts the deal from it.
- The built rooms server ran locally with a temporary database. Real HTTP submissions, ranking, an invalid-request rejection and the name form were exercised, and screenshots were inspected in English and Hebrew at 390x844 and 1440x900.
- Not verified: the Render deployment, which happens on push.

## Daily deal at Expert level, with a visible clock

- The daily deal is now played against the Expert computer. The header reads "Daily deal · Expert", and the daily sheet says so. Results submitted earlier on the day of this change were played at Normal.
- During a daily game a brass clock in the header shows the running time, with a ticking hand, next to today's fastest win on the shared board ("Best today 9:58"). Before anyone has won it says "Fastest win tops the board". The time turns copper once it passes the best time. Offline, the clock still runs without the best time.
- The daily result plaque shows "Your time" in large figures and, once the automatic submission returns, a "#N today" rank badge.

Verification:
- 187 Vitest tests, typecheck and the production build passed.
- 41 Chromium end-to-end tests passed. The daily test checks the Expert label and the clock with a mocked best time. A new test wins a resumed daily game and checks the large time, the automatic leaderboard submission, the rank badge and the Leaderboard sheet.
- The clock was inspected against the local rooms server at 390x844 (Hebrew), 1440x900 and 844x390.

## Full-screen table in phone landscape

On phones in landscape (height up to 540 px, width at least 700 px), games against the computer and online games now use the whole screen for the table. The side column is gone:
- The header becomes a round brass menu button on the left side of the felt that opens the existing table menu. In online rooms it is the existing Menu button. During a daily deal the clock sits under it. The brand, mode line and language picker are hidden there; the language can still be changed from the lobby.
- The turn status becomes a slim floating note on the left side, between the seats.
- Call TOUCH becomes a large brass coin (92 px) on the right side of the felt, within easy reach of the right thumb. It is dimmed and desaturated when calling is not allowed. Discard and Pass appear under the coin when needed.
- The placement is the same in English and Hebrew.
- Tableau fans grow toward the center, so the side controls stay clear. This was checked with eight-card piles at 844x390.
- The TOUCH proof and the tutorial keep the previous side-panel layout, because they need more controls and space.

Verification:
- Typecheck, the production build, 187 Vitest tests and 41 Chromium end-to-end tests passed.
- Screenshots were inspected at 740x360, 844x390 (English and Hebrew, daily clock) and 932x430, with Call TOUCH enabled and disabled, plus a crowded tableau and the tutorial.
- Not verified on a physical phone (notches and safe areas).

## Fair daily clock: only the player's turns count

The daily clock no longer measures wall-clock time. A new `Stopwatch` (`src/ui/stopwatch.ts`) runs in a daily game only while all of these hold:
- the player is to move (or is proving their own TOUCH call)
- the opening deal animation has finished
- no engine reply is pending

The clock is paused during the computer's turn, including its move delay from the Pace setting and its Expert thinking time, which depends on the device. So pace preferences and device speed no longer change daily results. When paused, the clock's hand stops and its figures dim. The daily sheet now says "The clock runs only on your turns." Games against the computer outside the daily deal still use running game time, as before. The result screen, the share text, records and saved games all read the same stopwatch. The saved time is refreshed when the app goes to the background, so a reload does not erase thinking time.

Verification:
- 188 Vitest tests passed, including a new stopwatch test. Typecheck and the production build passed.
- 42 Chromium end-to-end tests passed:
  - The won-daily test checks that the clock runs from the saved 1:35 on the player's turn.
  - A new test checks that the clock stays paused at the saved time throughout the computer's turn, with a 2-second pace.
- Running and paused clocks were inspected in screenshots.

Limitation: daily results submitted before this change were measured in wall-clock time. The leaderboard database is still on Render's ephemeral free-tier disk, so it is lost when the server restarts.

## User-experience batch: clearer rules, guidance, comfort and progress

Six stages, each committed separately.

1. **Reserve rule.** The reserve must be played before drawing only when its top card fits one of the eight side (tableau) piles: a matching card or an empty pile. Loading the reserve onto the opponent's reserve or waste is optional and never blocks a draw (`reserveObligations` in `src/engine/moves.ts`, used by the draw and pass gates). When a draw is refused, the player's reserve flashes, in all modes. The tutorial's reserve lesson now teaches this rule, and RULES.md was updated.
2. **Guidance against the computer.**
   - Legal-target highlight: picking or dragging a card outlines its legal destinations. Chains are checked with `findChainTransfer`, using a small search budget. This is on only against the computer outside the daily deal and in the tutorial; never online or in the daily deal.
   - Hint button: on Easy and Normal only, never in the daily deal. The worker asks the Hard-level `chooseAction` on the public board (`Session.hint`). The suggested source and destination pulse for 3 seconds; the stock or the Pass button pulse for a draw or a pass. RULES.md records both.
3. **Comfort, in all modes.**
   - A "Card marks: Normal / Large" setting overlays a bold rank and suit on each face's corner. It is sized to the strip a fan leaves visible.
   - Double-tapping a card within 300 ms sends it to the first foundation that accepts it. Otherwise the card shakes and nothing is sent.
4. **Following the opponent.**
   - The opponent's last placement is outlined at its origin and destination, with a dot. The mark stays until the player acts.
   - When the turn comes back, the player's seat glows for 0.9 s and phones vibrate for 12 ms, with no sound.
   - On Easy against the computer (not daily), Undo takes back placements made before drawing. The history is cleared on a draw, at the end of the turn, and on any TOUCH call or computer action.
5. **Feel.** A win holds the table for a 1.4 s foundation wave before the result screen. The table also fades and slides in when a round starts. Both are skipped with reduced motion.
6. **Progress.**
   - Five local achievements (`src/ui/achievements.ts`, `touch-achievements-v1`):
     - first win
     - Expert win (includes the daily deal)
     - correct TOUCH call
     - 7-day daily streak
     - a win in under 5 minutes
   - Four of them unlock rewards: two table colors (Royal purple, Midnight) and two backs for the player's own cards (Jade, Onyx). Locked rewards are shown disabled in settings, with the achievement that opens them.
   - The result screen shows a "New achievement!" badge.
   - A lobby "My progress" sheet shows:
     - a five-week daily calendar with the current and best streak
     - records per level
     - the achievements

Verification:
- 193 Vitest tests passed, including new tests for `Session.hint`, `Session.undo`, achievements and the reserve rule. Typecheck and the production build passed.
- 50 Chromium end-to-end tests passed. New tests cover:
  - highlights against the computer, and none in the daily deal
  - the hint, and no hint on Expert
  - double-tap to a foundation, and the shake
  - the large-marks setting persisting after a reload
  - the last-move mark and the turn glow
  - undo on Easy
  - the win wave before the result
  - achievements on the result screen
  - the progress sheet and locked rewards
- Screenshots were inspected in Hebrew and English at 390x844 and 844x390: lobby, progress sheet, legal-target selection, hint, and large card marks on a crowded table.

Limitations:
- The card-back choice colors seat 0, the player's seat against the computer. In an online room where the player sits second, their own backs stay red.
- Achievements and progress are stored on this device only.
- Not tested on a physical phone.

### Fixes after a phone test
- **Turn vibration not felt.** The turn buzz fired in the same moment as the placement cue of the opponent's last move. A new vibration replaces a running one, so the 8 ms placement cue cancelled the 12 ms turn buzz, and 12 ms is too short to feel on many phones anyway. The turn cue is now a 35-70-35 ms double pulse, sent 160 ms after the move. An end-to-end test records `navigator.vibrate` and checks that the double pulse is the last vibration. Vibration still follows the "Sound & vibration" setting. Not yet re-checked on a physical phone.
- **Unclear how to unlock rewards.** Locked colors and backs now keep their own name. Under each row a note says exactly what opens each one (for example "Onyx — Win a game in under five minutes."). The "My progress" achievements name their reward ("Reward: Onyx card back"), and so does the result badge.

### Smoother play and clean marks (after a second phone test)
- **Where the heaviness came from.** A timeline of worker messages was recorded in a production build. Each computer decision takes 3–10 ms in the worker. The main thread was idle for about 90% of a profiled game, with 4x CPU throttling. The wait was the pacing: every computer step, routine draws and discards included, waited the full Pace delay (500 ms on Normal). A computer turn of five steps therefore held the player for about 2.5 s. Games against the computer use no server.
- **Fix.** The worker now reports the kind of the planned step, and the page paces each step by its kind:
  - placements: 80% of the Pace delay
  - discards and passes: 55%
  - draws: 45%
  - TOUCH proofs: unchanged

  On Normal, a draw-and-discard turn went from about 1.0 s to about 0.55 s, as measured in the same timeline.
- **Stray dots on the table.** All table marks are now drawn as an overlay with an inset ring inside the element. This covers the selected card, legal targets, the hint and the opponent's last move. The marks were previously outlines and filters drawn outside the card, and the Android WebView left stray pixels at their edges after removal. The hint pulse now animates only opacity, and the win wave no longer animates a filter. This is not re-checked on the phone yet.
- **Status text.** During the computer's turn the status now reads "The computer is playing…" instead of the player's instruction.
- **Pile labels.** On phones up to 520 px wide the pile labels are tighter, and the Hebrew waste label is the short "זריקה". "Stock 27 / Waste 5 / Reserve 13" no longer run together. This was checked at 360 px in English and Hebrew.

Verification: 193 Vitest tests and 50 Chromium end-to-end tests passed. Typecheck and the production build passed.

## Flick to discard, smarter double-tap, explained TOUCH proofs, softer lobby entrance

- **Flick to discard.** A quick upward flick of the drawn card throws it on the waste. The flick must move more than 45 px up, mostly vertically, within 350 ms. A slower drag still places the card where it is dropped. The status line now says "Place the drawn card, or flick it up to discard."
- **Smarter double-tap.** A double-tapped card goes:
  - to a foundation if one takes it
  - else to the single non-empty side pile that takes it
  - else, when it fits only empty side piles, to the first empty one

  When several non-empty piles take it, the choice is left to the player and the card shakes. Two quick taps on the same card now count as a double-tap even when the second was meant to deselect.
- **Explained TOUCH proofs.** While the computer proves a TOUCH, the status panel tells the story, with real card names:
  - the disputed move ("Before your move: Q of clubs · Me reserve → tableau 3")
  - which card could reach a foundation and in how many moves
  - "Step n of N" for the next move

  The next move's source and destination pulse on the table before it is played. The worker sends the computer's public route with each proof reply (`Reply.route`/`step`). `src/ui/proofStory.ts` replays the route on the public board to name the cards. On desktop the story uses two columns. In phone landscape it drops the disputed line so the controls still fit.
- **Lobby.**
  - The diagonal hatch over the picture is gone. The reading shade now sits on its own layer.
  - On the first lobby view after the app opens, the picture stays put while the shade fades in, the top bar drops in, the buttons rise one by one and the daily medal pops last. In the Android app this waits for the page load, when the native opening picture fades.
  - Returning from a game shows the lobby without the animation. Reduced motion skips all of it.
- **Android opening screen.** The native picture now covers the screen like the lobby (center, 52% down) instead of being stretched, and fades over 600 ms. This needs the new APK.

Verification:
- 194 Vitest tests passed, including the route-card replay test. Typecheck and the production build passed.
- 53 Chromium end-to-end tests passed. New or updated tests cover:
  - the flick discard
  - the empty-pile double-tap and the shake with two choices
  - the proof story and its highlights
  - the lobby having no hatch and animating only on the first visit
- Screenshots were inspected: proof panels at 390x844, 844x390 and 1366x768, and lobby frames at 0, 350, 700, 1000 and 1800 ms.
- The Android Java change is built by the release workflow only; it was not compiled or run locally.

## Screen transitions and a visible lobby entrance

Phone feedback: screens and sheets swapped instantly, and the lobby entrance was not seen. In the Android app most of it ran under the fading native opening picture, and the moves were small.

- **One transition helper.** `go(update, motion)` in `src/ui/transition.ts` wraps a screen change in `document.startViewTransition` with `flushSync`. It marks the motion on `<html data-motion>` and the reading direction on `data-rtl`. The motions:

  | Motion | Animation | Used for |
  | --- | --- | --- |
  | `push` | The new screen slides in from the reading end, the old one shifts and dims. 360 ms. | Find a player, Play with a friend, Learn to play, the matched room, Continue your table, Guided tutorial |
  | `back` | The reverse. 320 ms. | Cancel, leaving a room or the tutorial, Main menu, Menu |
  | `table` | The lobby leans in and fades, the table settles. 450 ms. | Play now, Play against the computer, Continue your game, the daily deal, Rematch, Restart |
  | `sheet` | The sheet or table menu rises from below and falls back when closed. | Settings, My progress, the daily board, the table menu and its pages |

  Without View Transitions support the change applies at once and the new screen and sheets fade in (`data-vt="off"`). Reduced motion applies changes without animation. A newer transition replaces a running one, so quick taps do not stall. The result card now rises in when a round ends.
- **Lobby entrance, first view after opening.**
  - The page shows the same title as the native opening view: "♠  T O U C H", serif, 5.5% of the width, baseline 12% down, gold. In the app it also shows "PREPARING YOUR TABLE" at 88%. When the native picture fades, nothing moves.
  - In the Android app the entrance now waits for page load plus 700 ms, after the native fade has finished. On the website it starts at once.
  - Then the title lifts away, the shade fades in and the top bar drops. The buttons rise one after another (36 px with a slight overshoot, 90 ms apart). A gold glint crosses the main button, the daily medal pops and the footer fades in. Total about 1.6 s, with no `filter`.

Verification:
- 198 Vitest tests passed, including 4 for `go`:
  - change inside a transition
  - newest marker kept
  - fallback without support
  - reduced motion
- Typecheck and the production build passed.
- 55 Chromium end-to-end tests passed. Two are new:
  - every screen change uses the right motion (push, back, sheet, sheet, table, sheet, back)
  - the simulated Android app holds `entry-wait` under the same title, then enters
- Frames were inspected at 390x844 in Hebrew from the production build:
  - the lobby entrance on the website and in the simulated app
  - push and back (right to left)
  - sheet open and close
  - table entry
  - the table menu
  - Main menu
- Not yet verified on a physical phone.

## Lighter game entry, transitions that do not freeze, a steady lobby and a shorter table menu

A phone recording showed the View Transitions from the previous change freezing the screen. Tapping "Play against the computer" left a dimmed, frozen lobby for about a second before the table popped in. "Play with a friend" and "Learn to play" held the pressed button for about 0.6 s, then switched without visible motion.

- **Transitions without freezing.** `startViewTransition` is gone. `go(update, motion)` in `src/ui/transition.ts` now works in three steps:
  1. In the same frame as the tap, it marks `html[data-leave]`, and the current screen fades with opacity and transform only.
  2. After 120–150 ms it applies the change with `flushSync`.
  3. It marks `data-enter`, and the new screen comes in over 260 ms: a 28 px slide for push and back, a fade for the table.

  The heavy first render of the new screen happens after the old one has faded. Taps during a change are ignored.
  - Sheets and the table menu rise in when they open (`open` is immediate). They fall away over 160 ms before closing (`close`), and also when the screen changes.
- **Opening deal.**
  - Both sides now deal at once.
  - The four tableau cards fly out together, 45 ms apart.
  - The reserve goes over as one stack with its top card turned, instead of 13 separate flights.
  - The pack then slides to the stock.

  Measured from the tap to the end of the deal on production builds (median of 3):

  | CPU | Previous commit | This change |
  | --- | --- | --- |
  | Desktop speed | 5.5 s | 1.1 s |
  | 4x slower | 6.6 s | 1.6 s |
- **Steady lobby.** The button block is the same in every visit. At most one unfinished thing (a saved game against the computer, else the last room) shows as a chip floating above the buttons, with a dismiss button. The "Your record" line left the lobby; the records stay in My progress.
- **Table menu.** The order is now Settings, Restart, Rules, Main menu. The guided tutorial is a button on the rules page.
- **In-game settings scroll.** Settings and other long table dialogs now scroll inside their frame (`overflow-y: auto`, `overscroll-behavior: contain`). The phone sheet was cut off by `overflow: hidden`.

Verification:
- 198 Vitest tests passed, with the `go` tests rewritten for the new flow (fake timers):
  - leave, change, enter
  - ignored double taps
  - immediate open and delayed close
  - reduced motion
- Typecheck and the production build passed.
- 59 Chromium end-to-end tests passed. New tests cover:
  - the leave sequence (push, back, close, table, back), with the old screen leaving in the same frame as the tap
  - the opening deal ending in under 1.1 s
  - the lobby primary button keeping its exact position with a saved game
  - the table menu order
  - wheel-scrolling the in-game settings to Done at 390x844 and 844x390
  - the tutorial button on the rules page
- A recording at 390x844 in Hebrew with the CPU slowed 4x was inspected: the lobby fades, then the table fades in and deals. This is not a real phone.

## Promo video (English and Arabic captions)

`docs/store/promo-en-30s.mp4` and `docs/store/promo-ar-30s.mp4`:
- vertical 1080×1920, 30 s, 30 fps, H.264 with AAC audio, about 6 MB each
- seven scenes from the real production build: the lobby entrance, the opening deal, play, a missed route with the computer's TOUCH proof, modes (settings, a friend's table, Daily Deal), a win with the result card, and an end card
- scenes 2–6 sit in a phone frame over the blurred lobby art, with a caption above it

How it is made (`scripts/promo/`, no new project dependencies):
- **`promo.spec.ts`** (Playwright, own config) plays scripted scenes against the local room server and records them.
  - The scenes are a seeded game played from quiet engine hints, plus fixed positions for the TOUCH and win scenes.
  - Recording uses the DevTools screencast (timestamped JPEG frames) and the game's own WebAudio output (redirected to a MediaRecorder).
  - A visible finger follows the pointer.
  - The same file renders the captions, background, phone frame and end cards as PNGs in Chromium. Arabic uses the Cairo font fetched with `npm pack` into the output folder, so the project gets no new dependency.
- **`compose.mjs`** builds each segment with ffmpeg, joins them with 0.3 s crossfades and mixes the recorded sounds at their timestamps.
- The output folder defaults to the system temp directory, because Playwright empties `test-results` on every run.

Verification:
- All 5 capture scenes and the stills test passed.
- ffprobe shows 1080×1920, 30/1 fps and 30.000 s for both video and audio, in both files.
- The audio peak is about −5 dB. It is silent during the lobby and modes scenes, which have no game sounds.
- Frames sampled every 0.5 s across both videos were inspected: no black or empty frames, captions not cut, Arabic right-to-left and connected, and the result card readable for about 1 s.
- Not checked: the Arabic wording by a native speaker, and playback on a real phone or social app.
- Seen in the video: the result card's record line reads "1 wins in 1 games" (plural not adjusted). This is an app wording issue and was left unchanged.

## Room server capacity, measured

Load test `scripts/load/rooms-load.ts`:
- Simulated pairs of players in private rooms, at human pace (1–3 s per action).
- Each player keeps one long poll open, as the app does, and plays the move the Easy computer would choose.
- An optional warm-up plays fast first, so games reach their middle and the saved state is large.

Setup: the room server ran on one pinned CPU core of the development container, with a SQLite file database. The players ran in 3 other processes.

| Rooms (players) | Game stage | Server CPU (one core) | Action latency p50 / p95 / max | Errors |
| --- | --- | --- | --- | --- |
| 600 (1,200) | start, before the fix | 55% | 85 ms / 390 ms / 8.3 s | none |
| 600 (1,200) | start, in-memory DB | 44% | 1.8 ms / 11 ms / 0.1 s | none |
| 600 (1,200) | start, `synchronous=NORMAL` | 46% | 2 ms / 15 ms / 0.08 s | none |
| 900 (1,800) | start, `synchronous=NORMAL` | 67% | 6.6 ms / 80 ms / 0.8 s | none |
| 300 (600) | middle (avg. state 105 KB), `synchronous=NORMAL` | 81% | 36 ms / 185 ms / 8.9 s | timeouts for a few players |

- **Disk sync stalls (fixed).** Every SQLite commit synced the disk while the event loop waited. That stalled every room on the server. `PRAGMA synchronous=NORMAL` (WAL) fixes it:
  - The database cannot be corrupted.
  - A process crash loses nothing.
  - Only an operating-system crash or power loss can lose the last commits.
- **The saved state grows over a game (not fixed).**
  - A game lasts 280–620 actions (12 simulated games).
  - Its JSON state grows by about 0.7 KB per action, to about 370 KB.
  - Each action parses, rebuilds and stores it about three times: the command, then both players' long polls waking up.
  - So the cost per action rises from about 1.7 ms of CPU at the start of a game to about 6 ms in the middle.
  - **Realistic capacity of one full core with the current design:** about 200 simultaneous online games (400 players) with comfortable latency, about 300 at the limit.
- **Long single actions (not fixed).** The slowest single engine action in 20 simulated games took 369 ms on a full core. The server is single-threaded, so every room waits that long.
- **Hosting.** On Render's free plan (`render.yaml`, 0.1 CPU), these figures shrink about tenfold. The free instance also sleeps after 15 minutes without traffic and takes up to a minute to wake. Its disk is ephemeral, so rooms and the daily leaderboard are wiped whenever it sleeps, restarts or redeploys.
- **Playing against the computer** runs entirely on the device and uses no server.

Also:
- The online two-player end-to-end test (`room-e2e/friends.spec.ts`) was out of date since the invitation redesign. It looked for a link field and a "Join game" button. It now takes the room address and uses "Join the table", and it passes.
- The Pages workflow now runs this test after the build. Previously it never ran in CI.
- The live server at onrender.com could not be reached from the development container (blocked by its network policy), so its current state was not checked.

## Online table responsiveness (after a recorded phone match)

A screen recording of a real online match on a phone showed the following problems.

| What was seen in the video | Cause | Fix |
| --- | --- | --- |
| Nothing moved after a tap until the server answered: a round trip to the hosted server, then the card jumped | Every online action waited for the server's reply | Placements and discards now show the predicted public board at once (`predict` in `OnlineRoom.tsx`). The server's reply replaces it; a refusal restores the real board. Draws still wait, because they reveal a hidden card. |
| An impossible drop hung, snapped back and was explained only after a round trip | The move was sent to the server to be refused | The board is public, so `canMove` refuses the move on the phone at once, with the same message and no request. A dragged card now flies back instead of jumping. |
| An upward swipe of the drawn card became "That move cannot be made." | The flick counted only if the whole gesture took under 350 ms from the first touch | It now also counts when the finger is still moving up faster than 0.35 px/ms at release, so resting on the card first is fine. A slow drag that stops is still not a discard. |
| The whole table jumped up about 10 px when a side pile grew long | The pile's scroll bar appeared in the layout flow | The scroll bar now floats in the gap under the pile. Measured at 411x914: row tops 289 → 280 before the fix, 289 → 289 after. |

Verification:
- 198 unit tests passed.
- 61 table end-to-end tests passed. New tests: a flick after resting the finger discards; a slow drag to an empty spot does not.
- 2 online room end-to-end tests passed. The new test checks two things:
  - An impossible placement shows the message within 300 ms and sends no request.
  - A discard shows on the waste within 400 ms while the server's reply is held back for 1.5 s.
- Not yet checked on a real phone.

`scripts/play/online-opponent.ts` plays a full online match through "Find a player" at human pace:
- Moves come from the computer player.
- It calls TOUCH from the boards it saw before the opponent's decisions.
- It was used for the recorded match.

## Room server moved to Frankfurt (free plan)
The online room server now runs closer to Israel. The old service was in Oregon, so every move crossed the Atlantic and the US twice.

| | Before | Now |
|---|---|---|
| Service | `touch-game`, Oregon | `touch-game-eu`, Frankfurt |
| Address | https://touch-game.onrender.com | https://touch-game-eu.onrender.com |
| Plan | Free | Free (sleeps after 15 minutes idle, about a minute to wake, data lost on restart) |

- The new service was created through Render's connector with the same branch, build and start commands and the `HOST`/`NODE_VERSION` variables. It deploys on every push to this branch.
- It is not in `render.yaml`. That file still describes the Oregon service, which stays up as a fallback. The connector could not set a health-check path, so the new service has none.
- The web app (`roomsApi` in `src/ui/OnlineRoom.tsx`) and the online opponent script now use the Frankfurt address.
- The Android app allows both addresses, so switching back needs no new APK. **Older APKs only allow the Oregon address: online play there fails until the new APK is installed.**

Verification:
- First deploy went live in 36 seconds.
- `/TOUCH/` and `/api/daily/<date>` answer 200 on the new service.
- A CORS preflight from https://gilmilberg1.github.io is allowed.
- 198 unit tests passed; build passed; 2 online room end-to-end tests passed (local server).
- Not yet measured from Israel or played on a phone against the new server.

## Stray dots beside covered cards in a pile (reported from the phone)
- **The dots:** a card covered by the next one in a tableau fan showed a narrow strip of its artwork. The big pips, and the frame and figure of court cards, start inside that strip, so slices of them looked like stray dots and slivers beside the index. A pile scrolled to its end also cut a card at the left edge and showed only those slices.
  - **Fix:** a covered card in a fan now shows only its rank and suit on the plain card face. The top card keeps its full artwork. Cards in flight keep their full artwork too.
  - **Suit marks:** they now carry the text-presentation selector, so Android cannot draw them as emoji.
- **The ace of clubs:** it had a white box around the big club. The artwork's mask around the club was white instead of the card's cream. It is now cream.
- **A flaky test:** the online invitation end-to-end test failed in 2 of 8 runs. The deal animation's card copies kept `data-source`, so for about a second a click could hit two cards. The copies no longer carry it.

Verification:
- Before and after screenshots of a 7-card pile at 411x914, DPR 2.625.
- 198 unit tests passed.
- 61 table end-to-end tests passed. One test was extended: a covered card hides its artwork and shows its index, and the top card shows its artwork.
- The online room end-to-end tests passed 16 of 16 when repeated 8 times.
- Not yet seen on a real phone.

## Intro round, new waiting rooms with practice during search, and another round at the same table
Three features, on `touch/v2-milestone-1` only.

### 1. One-minute intro round
- Offered once in the lobby on the first visit ("New here? Try a one-minute round", dismissible). "Learn to play" now opens it, with "All lessons" one tap away for the full tutorial.
- A real table with a prepared opening (`src/ui/intro.ts`), played by the same engine and proof rules as a game:
  1. The player discards the drawn 10♦, which fits nowhere.
  2. The computer puts its reserve 2♥ on the 3♠ although the A♥ on a foundation was waiting.
  3. The player calls TOUCH, moves the 2♥ onto the A♥ and submits. The engine answers "Correct TOUCH" and the turn passes.
- Short feedback, then "Play a real game", "All lessons" or "Close". Skip works at every step.
- It never touches the saved game, the statistics or the achievements. The coach card never covers the footer actions. In phone landscape it docks on the far side of the table.

### 2. Waiting rooms and practice during the search
- **The scene:** one new scene (`src/ui/WaitingRoom.tsx`) replaces the old waiting screens. It shows a TOUCH table at eye level with a wood rim and green felt, the player's name at the near edge, and an empty armchair across.
  - The artwork was first drawn in CSS and inline SVG; it is now the owner's picture (see "Waiting room redesigned to the owner's mockup" below).
  - While waiting, only one small marker pulses.
  - When the other player sits down, their name fills the far plate and the light warms. The deal follows 1.3 s later (0.5 s with reduced motion).
- **Quick match:**
  - The room offers "Play the computer meanwhile" (primary) and "Cancel search".
  - The server no longer seats two searches at once: it pairs them into an invitation, and the room is dealt only after both accept. Each side has 30 s.
  - Decline, expiry, cancel and disappearance each send the other player back to the search with a one-line reason that names the other player. The server sends that name with the reason.
  - A declined or unanswered search stays paused until the player searches again on purpose. It cannot slip back through a heartbeat already on its way.
- **Practice during the search:**
  - It is a real game against the computer, marked "Practice", and it is never saved or recorded.
  - The search keeps running above the game. An invitation appears with the other player's name and a countdown; the player can finish the move first.
  - Once both accept, the practice ends and the online table opens.
- **Friend invitation:**
  - The host chooses a name, then sees "Invite a friend" (the device share sheet). "Copy link" is the secondary action, or the fallback where sharing is unavailable.
  - The friend's page (a plain phone browser is enough) shows "Gil is waiting for you at the table", an optional name field and one action, "Join the game".
  - Expired and full tables say so.
- Older clients still pair at once, without the invitation step, as before.

### 3. Another round with the same player
- At the end of an online round, both seats stay where they were. A sheet over the middle of the table shows:
  - the winner
  - the score at this table, with each number beside its name, also in Hebrew
  - "Another round with [name]?"
- After the tap, the button reads "Waiting for [name]…". The other side sees "[name] wants another round" and "Play again".
- The server keeps the round number, the score, both answers and who left:
  - A round is counted once, when it ends.
  - A new deal happens once, when both agree.
  - Double taps, repeated requests, a refresh or a late answer for an old round change nothing.
- "Leave table" tells the other player at once. A player who lapses past the grace period counts as gone too. The other side then gets "Find another player" and "Back to home".
- Disconnect wins and room release are unchanged.

### Verification
**Unit tests:** 209 passed.
- New room tests cover:
  - acceptance idempotency (one room)
  - decline
  - expiry and the paused search
  - disappearance
  - cancel and search again with no duplicate or self-match
  - a fresh search after a match
  - the score counted once and a single new deal
  - a stale rematch as a no-op
  - leave and lapse
  - mid-round leave refused
  - table info
- The intro scenario is checked against the engine:
  - the player has no legal placement except the discard
  - the computer had a direct foundation route
  - the proof is accepted as "Correct TOUCH"

**Typecheck and production build:** passed.

**Online end-to-end tests:** 5 tests, 15 of 15 passed when repeated 3 times, run with two or three isolated browser contexts at 390x844 against a local room server. A second local server deals a table one move from the host's win (`TOUCH_DEAL`, test-only).
- New tests:
  - practice while searching, then the invitation in the game, mutual accept, a win, a double-tapped rematch, the other side refreshing, round two and the score
  - decline and cancel without ghosts
  - a friend invitation with the host's name, a full table, and the host seeing the friend leave
- Updated: the two existing online tests now go through the new entry flow.

**Table end-to-end tests:** 62 passed.
- New test: the full intro from the lobby offer to "Play a real game", then back through "Learn to play".
- Updated: the tutorial test now reaches the lessons through "All lessons", and the lobby-chip test marks the intro as seen.

**Screenshots** (`docs/screenshots/waiting-rooms/`): before and after for quick match, host invitation and friend invitation, at the same sizes, with side-by-side `compare-*.jpg`.
- Sizes: phone 390x844 at DPR 2 in English and Hebrew, phone landscape 844x390 at DPR 2, and desktop 1440x900.
- After-only shots:
  - a 20-character name on the phone
  - the invitation above a practice game (English and Hebrew)
  - the end of a round and the rematch request (phone in both languages, landscape and desktop)

**Not verified:**
- Everything above ran in Chromium with simulated phones, not on a physical phone or in the Android app.
- The share sheet was not exercised: headless Chromium has none, so the copy-link fallback was what showed.

**Deploy check** (commit `26ef09e`):
- The Frankfurt and Oregon Render services are live with the new commit.
- The Pages workflow passed, and the APK workflow published `android-v2.0.33` from this commit.
- Live API on Frankfurt:
  - Two fresh tokens were paired into an invitation, and a repeated accept changed nothing.
  - The second accept dealt one room, and `info` named the host.
  - The host's seat showed round 1, score 0–0 and both profiles.
  - A rematch or a leave mid-round was refused.
  - An old-style search without `confirm` still got the old answer.
- The site on github.io could not be opened from the build container (blocked host), so the deployed web page itself was not looked at.

## Waiting room redesigned to the owner's mockup
The waiting room now follows the owner's two phone mockups: a first-person view of a round table in a dark lounge, with an empty green armchair across and the deck in the lamplight.

- **Picture:** `src/ui/waiting-table.webp` (1080x2050, about 110 KB) is the owner's second mockup with its text and buttons removed.
  - Removed: the TOUCH logo, the far chair icon and label, the name plate, and both buttons with their labels.
  - Method: Pillow and numpy only. Row interpolation with feathering on the felt and rim, wood grain borrowed from the rim beside the plate, and a coarse-to-fine smooth fill on the wall and over the knees. Then a 1.5x Lanczos upscale with light sharpening and grain.
  - The source mockup was 720 px wide, so the picture is softer than a native render. A full-resolution original would make it sharper.
- **Live parts on the picture**, positioned by their height in it, so they stay in place in portrait and in the landscape band:
  - the far seat: a small chair, "Looking for a player…" between gold rules, or the other player's name
  - the player's name in a brass-edged trapezoid plate set into the near rim
- **Round actions by the thumb** (`RoundAction` in `src/ui/WaitingRoom.tsx`):
  - The main action is a gold coin with a dark green icon. The other is dark felt in a gold ring with a gold icon. Labels sit under them and are the buttons' accessible names.
  - Used in every waiting-room state: name form, searching, invitation, paused search, host invitation, friend invitation and expired table.
  - The round-end sheet and the invitation above a practice game keep their pill buttons.
  - In RTL the main action is on the right, as in the mockup.
  - Smaller coins on short screens and short landscape.
- **Hebrew labels** now match the mockup: "תרגול מול המחשב" and "ביטול חיפוש". English is unchanged.

**Verification:**
- TypeScript check passed.
- Unit tests: 209 passed.
- Table end-to-end tests: 62 passed.
- Room end-to-end tests: 5 of 5 passed.
- The after screenshots and `compare-*.jpg` in `docs/screenshots/waiting-rooms/` were recaptured and reviewed: phone (English and Hebrew, with a 20-character name), landscape and desktop.

**Not verified:** a physical phone and the Android app.


## Lobby buttons rearranged to the owner's mockup
Only the buttons changed; the lobby picture is unchanged.
- The four ways in are round buttons with their labels underneath, in two columns by the thumb (`RoundAction`):
  - Top row: "Find a player" (a gold coin with a magnifier) and "Play with a friend" (dark felt in a gold ring).
  - Under them, as small coins: "Learn to play" and "Play against the computer".
  - Without the room server: "Play now" and "Learn to play".
- "My progress" moved from a pill under the buttons into the top bar, as a felt badge (★ over the count) between the language picker and Settings.
- A new player's "NEW? START HERE" mark is now a small gold dot on the "Learn to play" coin.
- The tagline is hidden on short phones.
- On wide screens (landscape phones and desktop), the buttons sit on a dark felt panel over the table.
- Kept, although the mockup leaves them out: the daily medal and the footer links (Privacy, Download for Android).

**Verification:**
- TypeScript check passed.
- Unit tests: 209 passed.
- Table end-to-end tests: 62 passed.
- Room end-to-end tests: 5 of 5 passed.
- Screenshots were compared with the mockup on a 390x844 phone (Hebrew and English), on a 360x640 phone, in landscape and on desktop.

## Fixes after the owner's phone screenshots: lobby layout and stale pixels on the table
- **Lobby buttons spread too wide, and the tagline gone** (owner's phone browser, 360x662 CSS px).
  - Cause of the spread: the two `1fr` columns grew to the 160 px buttons, so they ran to the screen edges.
  - Cause of the missing tagline: the short-screen rule hid it.
  - Now there are two fixed 140 px columns centred as in the mockup, and the tagline always shows. Short screens only get smaller coins.
  - A soft dark pool behind the group keeps the labels readable over the cards in the picture. The picture itself is unchanged.
  - Reproduced and checked at 360x662, 360x600, 390x844 and 412x915, in English and Hebrew.
- **Stale pixels on the table** (owner's Android screenshot): slivers of cards, shadows and corner indices, plus single coloured pixels, left where cards had been.
  - The table is now repainted in full once it settles after any change: a move, a card flight, a selection or a hint. An invisible veil under the cards (1/255 black) flips its tint 320 ms after the last change. That invalidates the whole table area, so every pixel of it is drawn afresh.
  - Card flights now use whole pixels and a flat 2D turn (`scaleX`) instead of a 3D `perspective`/`rotateY` turn.
  - A new end-to-end test checks that the veil exists, is invisible and flips after a move, and that each flight is 2D on whole pixels.
  - **Not verified on the owner's phone:** headless Chromium does not show the artefact, so whether it is gone has to be checked on the device.

**Verification:**
- TypeScript check passed.
- Unit tests: 209 passed.
- Table end-to-end tests: 63 passed.
- Room end-to-end tests: 5 of 5 passed.

## Lobby cleaned up and settings split into pages
The owner's phone screenshot showed two problems: too much text under the lobby buttons, and settings that mixed everything together (colours, then notes about locked items) on one screen. The owner chose "4 round buttons, clean" and "a menu with pages". The background pictures are unchanged.
- **Lobby**
  - The four round actions carry short one-line labels:
    - English: Find a player, With a friend, Learn, Computer.
    - Hebrew: מצאו שחקן, עם חבר, למדו, מחשב.
  - Their full names stay as accessible names (`aria-label`): "Play with a friend", "Learn to play", "Play against the computer".
  - The tagline is smaller and narrower.
  - The language picker left the top bar, which now holds only progress and settings.
  - The footer moved into Settings › About & privacy. It held: private rooms, the Android download, privacy and the version.
- **Settings** (new `src/ui/Settings.tsx`, used by both the lobby sheet and the in-game settings dialog)
  - A list of rows with icons and current values: Game vs computer (in computer games only), Table & cards, Sound & vibration, Language and About & privacy.
  - Sound is a switch in its row. Language is two buttons in its row (English | עברית).
  - Game, Table & cards and About each open their own page with a Back link. The page slides in, except with reduced motion. Focus returns to the row on the way back.
  - On phones the lobby sheet keeps one height, so it does not jump between pages. A long page scrolls inside it.
- **Locked colours and backs**
  - They are no longer disabled, and the list of notes under them is gone.
  - Tapping one opens a small card with how to earn it ("Royal purple · Win against the Expert computer.") and a "Got it" button. The choice does not change.
  - Escape, "Got it" or a tap outside closes only that card.
- **Tests**
  - Updated for the pages and for the language moving into settings: `e2e/table.spec.ts` and `room-e2e/friends.spec.ts`.
  - The locked-note test replaces the notes-list test.
  - New lobby/settings navigation test (360x662): one-line labels, no footer, current values in rows, the sound switch, Back with focus, privacy under About, and the same sheet height between pages.
  - `room-e2e/responsive.spec.ts` checks the four short labels and the full accessible names.

**Verification:**
- TypeScript check passed.
- Unit tests: 209 passed.
- Table end-to-end tests: 64 passed.
- Room end-to-end tests: 5 of 5 passed.
- After the last CSS touch (full-width Done in the in-game settings), the affected tests were rerun: 5 passed.
- Screenshots checked by eye:
  - 360x662, 412x915, 844x390 and 1280x800.
  - English and Hebrew.
  - Lobby, settings list, each page, the lock note, and in-game settings.

## Lobby actions ordered by weight (owner's choice "C")
After the previous version the owner said the buttons still did not look organised. I rendered three arrangements at the owner's app size (360x800): one row of four, an even 2x2 grid, and a wide main button with smaller ones. The owner chose the third, and asked for "With a friend" to stand out more and "Learn" to be the least prominent.
- **Find a player:** a wide gold button (pill), with the search icon beside the label. Without the room server, the same button reads "Play now".
- **With a friend:** a second wide button in green felt with a gold border.
- **Computer:** a small round gold-ringed coin below.
- **Learn:** a small round coin beside Computer, outlined and muted.
  - It is centred under "Play now" when there is no room server.
  - The gold dot for new players stays on it.
- The DOM order is now Find, Friend, Computer, Learn. The full accessible names are unchanged.
- Checked by eye at 360x800, 360x662, 360x600, 412x915, 844x390 and 1280x800, in English and Hebrew. The background picture is unchanged.

**Verification:**
- TypeScript check passed.
- Unit tests: 209 passed.
- Table end-to-end tests: 64 passed.
- Room end-to-end tests: 5 of 5 passed. The label order check in `room-e2e/responsive.spec.ts` was updated to the new order.

## Table header: the menu always in view, a compact clock and title, and clear of the camera
The owner's screenshots of a daily deal in the Android app (360x800) showed four problems:
- The "Table menu" button was pushed off the screen.
- The clock with its "Fastest win tops the board" line filled the header.
- The TOUCH title was large.
- The header sat behind the phone's front camera.

Changes:
- **Menu button:** the round settings icon (⚙) used in the lobby replaces the "Table menu" text button. It is always at the end of the header, and keeps "Table menu" as its accessible name. Phone landscape uses the same icon in its floating button, instead of three lines.
- **Daily clock:** smaller. On phones (≤700 px wide) it shows only the time; the hint stays on the daily sheet.
- **Title:** the TOUCH title in the table header is smaller.
- **Camera cutout:** the Android app now passes the cutout's safe insets to the page as CSS variables (`--app-inset-top/left/right/bottom`, in CSS px).
  - It does this in `android/TableActivity.java`, after each page load and whenever the insets change.
  - It previously set padding on the WebView, which does not move the page.
  - The page uses the inset for the table header in portrait, the floating menu in phone landscape, and the lobby's top bar, medal and resume chip.
  - Browsers use `env(safe-area-inset-*)` as before, so a browser without a cutout looks unchanged.
- **New end-to-end test:** a daily deal at 360x800 with a 32 px inset. It checks that the menu icon is fully in view, the page has no horizontal scroll, the clock shows only the time, the header sits below the inset, and the menu opens.

**Verification:**
- TypeScript check passed.
- Unit tests: 209 passed.
- Table end-to-end tests: 64 passed before the new test was added; the new test passed on its own.
- Room end-to-end tests: 5 of 5 passed.
- Screenshots checked by eye at 360x800 (with and without the inset), 800x360 and 1280x800, in English and Hebrew.
- **Not verified here:**
  - The Java change was not compiled locally (no Android SDK in this environment). The APK workflow compiles it.
  - The cutout offset on the owner's phone still needs a check on the device after installing the new APK.

## Drawn face cards read correctly; stronger repaint against stray pixels

- **Misread rank (owner report: a drawn "J" turned out to be a queen):** on a 360 px wide phone the 2px selection ring sat over the artwork's corner index and hid the top of the "Q". Reproduced with Q♠ drawn at 360x780, DPR 3. A marked card (selected, legal target, hint, opponent's last move) now draws its artwork slightly inside the ring (`scale: .86`), and a covered card's index strip moves clear of the ring. New e2e test: the drawn card's art keeps at least 2px inside the ring.
- **Stray pixels after computer moves:** a layer dump (mobile emulation, DPR 2) shows that lanes that scroll sideways get layers of their own, and the repaint veil does not reach them. Changes:
  - each `.fan-scroll` is now tinted along with the veil;
  - inside the Android app, `TouchAndroid.repaint()` now also redraws the whole WebView natively once the table settles. The web page checks that the call exists first, so older APKs keep working;
  - the idle drag ghost is hidden (it was a filtered fixed layer);
  - the selected card no longer uses a `filter`.
- Verification: typecheck; unit 209/209; table e2e 66/66; room e2e 5/5.
- Limitations: the stray pixels come from the device's GPU and were never reproduced in headless Chromium, so whether they are gone must be checked on the phone. The native `repaint()` needs the new APK, which CI builds; it was not compiled locally.

## Online TOUCH call, closed foundations, double tap to an empty pile only, and spectators (stage A)

- **Online TOUCH call (owner report: the proof did not open against a human).**
  - The server path worked (`tests/rooms.test.ts`), but a call failed silently in three cases:
    - it carried an old board revision because the opponent had just moved, and got 409 "Board updated";
    - the turn had already passed;
    - there was nothing to dispute yet.
  - A first call (`call` without `baseline`) is now accepted with an older revision while its sender may still challenge.
  - A call after the turn passed is answered with "The turn already passed. Call TOUCH during your opponent’s turn."
  - The button stays disabled until the opponent has made a decision.
  - The online proof footer now shows the same guidance as against the computer ("Demonstrate your route, then submit.", "Before move").
  - New room e2e test: one player moves, the other calls TOUCH, and the proof opens.
- **Completed foundation.** A foundation holding Ace to King lies closed: its King shows the card back (deck 0 or 1, as for the stock).
  - The King lands face up and turns over after about 0.3 s; there is no animation with reduced motion.
  - A pile already complete when the table appears shows closed without the turn.
  - New e2e test.
- **Double tap.**
  - Double tap now works only on the player's own source card (the reserve, or the drawn card).
  - It lays that card only on the first empty side pile. It never sends a card to a foundation or onto another card, and it never moves an Ace (an Ace on an empty pile would be a TOUCH violation).
  - Otherwise the card shakes. Side-pile cards do not react.
  - The e2e tests were updated.
- **Spectators.**
  - New route `GET /api/rooms/{id}/watch` (long poll, no token). It returns the same public view the players get (no hidden card), with names, round and score.
  - Watching keeps no seat and does not extend the room's life. There are at most 50 waiting spectators per room.
  - New route `GET /api/live` lists up to 20 tables dealt through "Find a player" (new `public` column). Friend tables are never listed.
  - On the client:
    - `#watch=<id>` opens a read-only table (`WatchRoom`), which shows both players' names;
    - an eye button in the lobby opens "Live games";
    - an eye button at an online table shares its watch link. The Android share bridge now also allows `#watch=` links; this needs the new APK.
- **Verification:**
  - typecheck;
  - unit tests 210/210, including a new spectator test (no seat, no presence refresh, no hidden cards, friend tables not listed);
  - table e2e 67/67;
  - room e2e 7/7, including the new spectator and TOUCH-call test and the empty live list.
  - Screenshots checked at 360x800: the closed foundations, the live-games sheet and the watch screen.
- **Limitations:**
  - Rooms and the live list still live on the free Render instance, which wipes them when it sleeps.
  - Tournaments (stage B, a private tournament by invitation) are not built yet.
  - Android code was not compiled locally; CI builds the APK.

## Optional opponent move highlight

Game vs computer now includes a persisted last-move switch, off for new and existing preferences. The marker previously scaled exposed card faces to 86%; last-move rings now preserve artwork dimensions. Production build and strict typecheck passed. The focused Chromium test passed, covering immediate on/off changes after a computer turn, source and destination markers, unchanged face dimensions, clearing after player action and persistence on reload. Android WebView artifacts still require device verification.

## TOUCH alarm and private tournaments by invitation (stage B)
- **TOUCH alarm.** The moment a TOUCH call opens a proof, every screen at the table shows a big centered "TOUCH!" with gold rays and a short subtitle. It lasts about 2.6 s and does not block taps.
  - The player called on sees "{name} called TOUCH on you!", the caller sees "You called TOUCH. Show the route!", and a spectator sees "{name} called TOUCH!".
  - It comes with a new rising "alarm" sound and a vibration pattern (both follow the sound setting).
  - The text follows the language direction (checked in Hebrew).
  - With reduced motion it shows without animation.
- **Private tournaments** (server `server/tournaments.ts`, client `src/ui/Tournament.tsx`). These count for nothing outside the tournament: there is no ranking or ELO.
  - A trophy button in the lobby opens "Private tournament": up to 4 or up to 8 players, knockout or groups + playoff.
  - The organizer shares `#tournament=<id>`. Friends join with a name, a joined player may leave before the start, and only the organizer starts (knockout needs at least 2 players, groups at least 3).
  - **Knockout:** the order is drawn at random, and byes go to the first seeds.
  - **Groups:** up to 5 players play one group, more play two. Everyone plays everyone (3 points for a win, 1 for a draw). The top two go to the playoff: a final, or crossed semifinals A1-B2 and B1-A2 then a final.
  - Each match is one round, in a room of its own opened as soon as both players are free (one match at a time per player).
    - The seat is the player's device token, so "Play your match" seats the player directly.
    - Tournament rooms are not in the live-games list, and there is no rematch in them.
    - The round end offers "Back to the tournament".
    - Others' live matches have a Watch button.
  - A drawn knockout match is replayed in a new room. A player who leaves a match for 90 s loses it (the existing room forfeit), and the result reaches the tournament.
  - The Android share bridge now also allows `#tournament=` links; this needs the new APK.
- **Verification:**
  - typecheck;
  - unit tests 215/215, including 5 new tournament tests: knockout of 4; byes and a draw replay; a group of 3 one match at a time then the final; 8 players in two groups with crossed semifinals and the full/started errors; a real room forfeit crowning the champion;
  - table e2e 67/67 (the proof test now waits for the alarm to leave before its screenshot);
  - room e2e 8/8, including the new two-browser tournament: create, invite by link, join, start, play the final, no rematch, champion shown; and the alarm on the called player's screen.
  - Screenshots checked at 360x800 in Hebrew: the lobby with the trophy, the tournament sheet, the invitation, the organizer's lobby, the running groups page, and the alarm for the called player and for the caller.
- **Limitations:**
  - Tournaments live in the same SQLite file as rooms; on the free Render instance they are wiped when it sleeps or redeploys (12-hour lifetime otherwise).
  - If both players of a match vanish, that match (and so the tournament) stalls.
  - No scheduled events, tiers or ELO yet (they need persistent storage, deferred by the owner).
  - Android code was not compiled locally; CI builds the APK.

Android Settings > About & privacy now reads the installed package version from the native bridge. Older APKs point to Android app info. The game build is labeled separately. Strict TypeScript, production build and the focused settings browser test passed. Native packaging is verified by the Android release workflow.

## Online ratings (Elo), tiers and leaderboard, stored in Turso (owner's choice: Turso free plan)
- **Storage** (`server/store.ts`):
  - With `TURSO_URL` and `TURSO_TOKEN` set, the server keeps ratings in a Turso database through Turso's HTTP API (`/v2/pipeline`, JSON). No client library is added.
  - Without them, ratings live in the server's own SQLite file (tests, local runs).
  - The protocol shape (typed values, batch steps with conditions) was checked against the official `@libsql/hrana-client` source. That package was not added to the project.
  - Rooms and tournaments stay in the local file.
- **Ratings** (`server/ratings.ts`):
  - Elo: everyone starts at 1200. The change is K × (score − expected), with K 40 for a player's first 10 games and 24 after.
  - Tiers: A 1500+, B 1300+, C 1100+, D below. A tier is given after 5 rated games ("New" until then).
  - Only rounds at "Find a player" tables count, including rematch rounds and forfeits. Friend tables and private tournaments do not.
  - Updates are serialized per server and retried twice. Changes are added, not overwritten, so another server's update is kept.
  - Players are identified by the digest of their device token, which is never sent to clients.
- **API:**
  - `GET /api/rating`: the player's own rating, tier, place and results.
  - `GET /api/leaderboard`: the top 50 players, cached for 15 s.
  - A Turso failure is a 503 "Ratings unavailable", never a crash.
  - After a rated round, the room shows both players their new rating (`rated`, `rating` in the room reply, kept per round).
- **Client:**
  - At the end of a rated round: "Rating 1220 +20" (and the tier once there is one), or "Updating rating…" for up to 20 s.
  - "My progress" opens with "Online rating": the player's rating, tier, place and wins/losses/draws, the leaderboard with the player highlighted, and the tier rules.
- **Verification:**
  - typecheck;
  - unit tests 221/221, including 6 new ones:
    - Elo math and tiers;
    - wins, draws, ranks and names on the local store;
    - the tier after 5 games;
    - the Turso client against a local stand-in speaking the same JSON pipeline: bearer token, integer encoding, rollback of a failed transaction;
    - a forfeit at a "Find a player" table reaching the ratings and both players seeing their new rating;
    - a friend table not rated.
  - Room e2e 8/8: the match test now checks "Rating 1220 +20" / "Rating 1180 −20" after the first round, "+18" after the second, and the rating and leaderboard in "My progress".
  - Table e2e 68/68 after merging the parallel 3D-table and Android-version commits. Before the merge, one unrelated computer-proof test timed out once while screenshots ran in parallel, and passed twice when rerun alone.
  - Screenshots checked at 360x800 in Hebrew: both round ends and "My progress".
- **Not verified yet / limitations:**
  - The real Turso database is not connected yet: it needs the owner's Turso account, the database address and a token set on both Render services. Until then production keeps ratings in the local file, which the free Render instance wipes.
  - Ratings are per device, like the player name: the website and the Android app (or a cleared browser) are different players.
  - Matchmaking does not yet pair by rating, and scheduled tier tournaments are not built.

## "Mahogany room": a table option on the owner's photograph
- New table option in Settings (`photo`, "Mahogany room"): the owner's photograph of an empty mahogany table (`src/ui/photo-table.webp`, 841x1870, 80 KB) is the surface, with the opponent and the room beyond the far edge. It follows the owner's choice to make it a settings option rather than a separate 3D button (the other session had reverted that preview).
- The piles lie flat on the photo, with no CSS 3D transforms (those left stray pixels in Android WebView before); the opponent's seat is slightly smaller. On an upright phone, the photo spans the width and its far edge is placed with viewport units, so the opponent's piles start on the wood.
- It applies where the other table colors apply (computer games, tutorial, intro). Online rooms keep their fixed table.
- **Verification:** screenshots checked at 360x800 and 412x915 (Hebrew, computer game); typecheck; unit tests 221/221; table e2e 67/67 (after the other session's revert of its 3D test).

## Turso connected in production
- The owner created the Turso database (Europe, Frankfurt) and set `TURSO_TOKEN` on both Render services; `TURSO_URL` was set through the Render API.
- After the redeploy, both services log "Ratings are stored in Turso".
- `GET /api/leaderboard` and `GET /api/rating` on the production server answer 200 with an empty board. A Turso failure would answer 503, so this confirms the schema was created in Turso and queries work.
- No "Rating update failed" or "Ratings unavailable" errors in the logs.
- A rated round on production has not been played yet.

## "Mahogany room": the piles in the photo's perspective (owner's markup)
- The owner marked up the splash: the opponent's three piles at the far edge with no panel, then the shared area, then the player's piles, with TOUCH and the status below.
- The photo table now gives the surface one shared perspective (640px, origin high). Every part is tilted back 24–26° like the tabletop (the rows from their near edge), and the opponent's seat is pushed deeper.
- Seat panels, row labels and pile counters are hidden in this view.
- **Verification:**
  - screenshots checked at 360x800 and 412x915;
  - table e2e 67/67.
- **Risk:** this brings back CSS 3D transforms, but only for this table option. Android WebView has left stray pixels with 3D transforms before, so it needs a check on the owner's phone.
- **Revised to match the splash (owner's feedback "follow the splash"):**
  - a gentler shared angle (12°, perspective 900px);
  - the far seat only slightly deeper;
  - the three areas packed from the far edge down (no even spacing, no row labels);
  - stocks show a stacked edge.
  - Screenshots checked at 360x800 and 412x915; table e2e 67/67.

## "Mahogany room": rebuilt from the splash on one table plane
- **Owner's direction:** stop pushing the whole regular screen into 3D. First rebuild the splash scene on the empty photo with only the cards, compare until every angle matches, and only then find room for the information, with no scrolling.
- **Step 1: the scene alone.**
  - Fitted a planar homography from "table units" (a card about 100 wide) to the photo.
    - Taken from the gold foundations frame of the owner's framed image.
    - Its proportions are chosen so that a card-sized slot lands on the photo's own card slot near the player, within about 2 px.
  - Laid the splash's cards on that one plane in a standalone page:
    - the opponent's stock, waste and reserve;
    - the four lanes on each side;
    - the 4 x 2 foundations frame;
    - the player's stock, discard slot and reserve.
  - Compared it with the splash side by side and as a 50% overlay: the frame, the slots, the lanes and both seats' piles coincide.
- **Step 2: the game uses the same plane** (`src/ui/photoTable.ts`, the board, `table.css`), on phones held upright.
  - The surface is the photo. It fills the width; on a short screen it slides up (the room is cut, the table stays whole); on a wide screen it is centred.
  - The board sets `--plane`, a CSS `matrix3d` from the homography and that fit. Each pile area (opponent's piles, the shared rows, the player's piles) is placed on the plane at its offset in table units.
  - The tableau fans keep their own spacing and scrolling.
- **Step 3: the information sits below the player's piles**, where the splash shows the hands.
  - Each player has a plate with name, status and the three TOUCH-call diamonds, with the player's own plate first (on the right in Hebrew).
  - Below the plates, the see-through footer holds the status, Hint and Call TOUCH.
  - The plates follow the footer's height (`--info`, measured), so the taller TOUCH-proof footer does not cover them.
  - No scrolling at 360x800 or 393x852.
- Landscape and the result screen keep the flat photo backdrop and the normal layout.
- **Verification:**
  - Typecheck passes.
  - Unit tests 224/224, including 3 new tests for the plane:
    - the frame corners and the photo's card slot (within 3 px);
    - the fit on phone, short and wide screens;
    - the CSS matrix against the homography.
  - Table e2e 67/67 (they run on the default table).
  - Screenshots checked at 360x800, 393x852 and 412x915, in Hebrew and English:
    - the opening deal, long fans, a drawn card;
    - the computer's TOUCH alarm and the proof footer;
    - the round end;
    - the first-time intro round;
    - landscape.
  - A 50% overlay of the 360x800 game screen on the splash: the piles, the frame and the slots coincide.
- **Not verified / limitations:**
  - Not yet seen on a real phone. This brings back one CSS `matrix3d` per pile area for this table option only, and Android WebView has left stray pixels with 3D transforms before.
  - During the opening deal, the flying cards are flat and land on the piles' screen boxes.
  - Online rooms still use their fixed green table, as before.

## "Mahogany room": sharp cards, real pile thickness (owner: "much more sharpness and quality, as in the splash")
- **No 3D layer any more.** Each pile box (a lane, a foundation, a personal pile) gets a flat 2D transform: the photo's perspective at its centre (`boxTransform` in `src/ui/photoTable.ts`).
  - The cards are drawn at their real size on screen instead of as a stretched 3D layer, so the far rows stay sharp.
  - This also removes the Android WebView 3D risk.
  - For a card-sized box the flat transform is within a pixel of the exact projection (unit test).
  - The gold foundations frame is drawn exactly, as an SVG outline of its projected corners.
- **Card look closer to the splash:**
  - stock, reserve, waste and foundations show stacked edges as thick as the pile (thin, medium, thick; `data-depth`), and the top card sits that much higher;
  - a soft shadow on the wood;
  - a light sheen from the far lamp and a hairline edge on each face;
  - livelier reds (the deck's crimson read dull on the dark wood);
  - brighter gold slot outlines.
- **Verification:**
  - Compared at 2x with the splash, crop by crop: the far rows are sharp and the piles are thick.
  - Screenshots at 360x800: Hebrew and English, a drawn card, the TOUCH proof footer.
  - Typecheck and build pass; unit tests 225/225; table e2e 67/67.
- **Not verified:** not yet seen on a real phone. The face colour filter adds a little paint work per card on slow phones.

## "Mahogany room": cards would not drag or answer a tap in the side lanes (owner's report), and readable indices
- **Bug, introduced by the flat-transform commit:**
  - The pile areas' layout boxes are invisible but stay in place, while their piles are drawn elsewhere in perspective.
  - The foundations' box lay over the left lanes on screen, and the rows' box lay over the opponent's piles. A touch there reached the empty box: no drag, no tap.
  - **Fix:** the layout containers ignore touches; only the pile boxes take them.
  - **New table e2e** (photo table at 360x800): every pile's centre reaches that pile (22 targets), and 8♣ drags from a left lane onto 9♥ in a right lane. Without the fix it fails on exactly those piles.
  - Swept the same check at 360x800, 393x852 and 412x915: no misses.
- **Readable cards:**
  - Every face shows a big bold corner index drawn as text (rank and suit, red or black), the way the splash's cards read. The artwork's own corner is tiny at this size.
  - Covered cards in a fan show the same index, narrower.
  - The index ignores the gold colour of the pile counters.
- **Sharpness:**
  - A layer check at phone resolution (2.625x) shows only 5 composited layers for the whole screen, so no card is drawn as a stretched bitmap.
  - Removed the colour filter on faces (one less paint pass per card).
- **Verification:** typecheck and build pass; unit tests 225/225; table e2e 68/68 (with the new photo-table test). Not yet seen on a real phone.

## Version number instead of the commit in About; sharper-cards change reverted
- **Revert:** the owner preferred the previous cards, so commit 6be7b5c ("sharper cards") was reverted. The cards are back to f647bde exactly.
- **Version number:**
  - About (and the small label in the game header) shows the game's version number from package.json, not the Git commit.
  - The number is raised on every push, and the owner is told which version each push carries.
  - 2.0.1 did not reach the site: the Pages check (scripts/check-pages.mjs) still looked for the commit label. It now checks the version label. The fix is **2.0.2**.
- **Verification:** typecheck and build pass (the built bundle carries 2.0.1); unit tests 225/225; table e2e 68/68.
- **Pages check** passes locally for 2.0.2 (`node scripts/check-pages.mjs` against the built site).

## 2.0.3 — Playable club table preview

Open /TOUCH/?preview=club in a browser for a separate game against the computer. The scene uses an edited version of the waiting-room photograph, with its velvet chair, lamp and curved walnut rail. The board starts at a checkpoint reached after 18 legal actions from deal 3. The preview skips saved-round and result writes, including on backgrounding. Normal entry and installed-app navigation use their existing game.

Verified a production screenshot at 390 × 844. At 360 × 800 the focused Playwright test found eight foundations and a four-card fan, moved the three of diamonds onto the two of diamonds with two taps, discarded, waited for the computer's turn and verified the saved round was preserved. Production build, strict TypeScript and the Pages smoke test passed. Physical Redmi testing remains open.

## 2.0.4 — cards keep the Mahogany table's tilt while they move
- **What the owner's video showed:** the table is crisp at rest. Every defect happened only in motion: in the deal, a draw, a computer move and a drag, the moving card was drawn flat and too wide, with a huge corner index, then jumped into the real card.
- **Cause:** every animation copy (opening deal, flying card, drag ghost) was placed by `getBoundingClientRect`, the upright box around the tilted card.
  - The copy lost the table's tilt and took the box's width.
  - Card content is sized in table units (scaled about 0.43 on the photo table), so an unscaled copy showed indices about 2.3x too large.
- **Fix (no engine change):** a perspective-aware placement in `src/ui/animateTable.ts`.
  - `Placement = { width, height, matrix }`: the card's own layout size plus the 2D matrix that puts it on screen.
  - The linear part is the product of computed transforms up to the table. The shift comes from the bounding-box centre, which an affine map preserves.
  - Flights, the opening deal (pack, deal, face-up turn, pack slide) and the drag ghost now animate between placements on the photo table, so a copy has the card's tilt and size on every frame and ends exactly on the card.
  - A flight measures its copy's containing block, because the table itself is the containing block while it slides in.
  - The face-up turn in the deal is a 2D narrow-to-full turn within the card's own tilt.
  - Flat tables keep the previous whole-pixel path unchanged.
- **Verification (run here):**
  - typecheck and build pass; unit tests 228/228 (new `tests/placement.test.ts`: tilted lane card, a drawn card turned 3°, resizing and scaling);
  - e2e 71/71 after merging 2.0.3 (club preview). The two new photo-table e2e tests use a fixed full deal and check that:
    - each dealt and flying copy starts tilted at table size and lands on its card within 1px;
    - the drag ghost equals the card moved with the finger, and a rejected drop flies back from where it was released.
  - Both new e2e tests fail on 2.0.2 and pass now.
  - The flat-table "whole pixels in 2D" test still passes. The Pages check passes locally.
- **Comparison video:** recorded locally at 360x800, DPR 2, with the same fixed deal on 2.0.2 and on this version; not committed.
- **Limits:** not yet seen on a real phone. Headless Chromium does not reproduce a phone GPU's rasterisation, so sharpness while moving on the device still needs the owner's check.

## 2.0.5 — court cards clear of the big index; no dashes on marked cards
- **Owner's report:** on a phone screenshot of the Mahogany table:
  - the drawn (picked) card showed dashed lines inside it;
  - on J, Q and K the big corner index sat on the picture.
- **Dashes:**
  - A marked card (picked, legal target, hint) shrank its artwork to 86% inside its ring. That revealed the artwork's own hairline outline as a second frame, which broke into dashes on the drawn card's 3° turn.
  - On the Mahogany table a marked card now keeps its full artwork; the ring alone marks it. The ring is thinner than the index's margin there, so it does not cover the rank.
- **Court cards:**
  - All twelve court artworks share one picture frame (13.1%–86.9% across, 9.1%–91% down). The big index column ends at 21%.
  - Court faces now get a `court` class. Their picture is cut at the frame (`clip-path`) and set right of the index column at nearly its printed size: 24%–95% across, centred down the card.
  - The same applies with the "large indices" option on the other tables, where the picture spans 31%–96% across.
- **Verification (run here):**
  - typecheck and build pass; unit tests 228/228; e2e 72/72; the Pages check passes locally.
  - A new e2e test checks, in each card's own units, that every court picture starts right of the index and ends inside the card, and that the picked card's artwork is not shrunk. It fails on 2.0.4 and passes now.
  - Before and after screenshots at 360x800, DPR 2, were checked by eye; they are not committed.
- **Still open:** on number cards 4–10 the index box can touch the top-left pip (for example, "10" is 23% wide in a 20% box). Moving pips clear needs artwork without the artwork's own corner index, which is not done.

## 2.0.6 — Mahogany table faces are the deck artwork exactly as drawn
- **Owner's request:** the cards must look exactly like the deck artwork, and the "10" digits must not smear over the pips.
- **Change:** on the Mahogany table a face is now only its artwork image, filling the card:
  - no overlay index, no court repositioning or clipping, and no sheen overlay;
  - covered cards in a fan show their strip of the same artwork, as real cards do;
  - marked cards keep their full artwork.
  - The 2.0.5 court layout remains only for the "large indices" option on the other tables.
- **Verification (run here):**
  - typecheck and build pass; unit tests 228/228; e2e 72/72.
  - A new e2e test checks that every face on the table (including a fan, a 10, the drawn J and the kings) has a hidden index, nothing drawn over it, visible artwork, no scale, clip or transform, and an image that fills the card.
  - A side-by-side of the source SVGs and the game's cards at 360x800, DPR 2, was checked by eye; it is not committed.
- **Limits:** on the tilted table the cards keep the table's perspective. At phone size their corner indices are the artwork's own small ones.

## 2.0.7 — 2D and 3D tables in Settings; the club table is a regular choice
- **Settings → Table & cards:** the table choice is split into two headed groups:
  - **Table 2D:** the seven flat tables;
  - **Table 3D:** the Mahogany room and the new Club room.
- **Club room:** the table from the `?preview=club` link, now selectable for any game.
  - It uses the photo-table layout with the club photograph. The room gets `table-club table-photo` through `tableClass()`, also in the tutorial and the intro round.
  - The preview link itself is unchanged.
- **Verification (run here):**
  - typecheck and build pass; unit tests 228/228; e2e 72/72.
  - The table-color e2e now checks both groups and that each 3D table uses the photo layout with its own picture.
  - Screenshots of Settings and of a club-room game at 360x800 were checked by eye.

## 2.0.8 — skew A/B on the photo table; tableau fans in a light arc
- **A/B of pile skew:**
  - `boxTransform()` takes a `skew` flag. Without skew it zeroes b and c, keeps a and d, and recomputes e and f so each pile's centre stays put. Piles still shrink with distance, but their edges stay parallel to the screen.
  - For comparison on a device, `?skew=0` lays the photo table without skew; the default is unchanged (with skew).
- **Comparison here (emulated, not on a real Redmi 13C):**
  - Setup: Chromium at 360x800, DPR 2, touch, Android Chrome user agent; the same board in A (skew) and B (no skew).
  - Covered: a number card, a court card and a deck back, before and after selection.
  - No dashed frame appears in either mode here (2.0.6 removed the shrink that caused it). B gives straight, crisp card edges; in A the skewed edges are slightly stepped.
  - Taps at each top card's centre and at points 20% in from its corners hit the right pile in both modes (0 misses).
  - Whether the dashes disappear on the device still needs the owner's check on the phone. B is not the default yet.
- **Arc:** on the 3D tables a tableau fan lies in a light arc. Each card turns about a point well below it, up to ±6° at the ends of a long fan. The fan's scroll box gets room above and below so the turned corners are not cut.
- **Verification (run here):**
  - typecheck and build pass; unit tests 229/229 (new: no-skew transform keeps scale and centre); e2e 72/72.
  - The photo-face e2e test now also checks the arc on a three-card fan.

## 2.0.9 — tableau fans stay on screen; a quiet footer with a central TOUCH button (3D tables)
- **Fans:**
  - The 2.0.8 arc turned cards about a point far below them, which moved the end cards about 24 table units sideways: off the lane, under the screen edge, with the first card's index hidden.
  - Each card now turns at most 2° about its own centre, and the middle of the fan rises a little.
  - On the 3D tables the top card stays where a lone card sits, and the fan grows toward the middle of the table: rightward in the left lanes, leftward in the right lanes. The overflow rule and the scroll slider are unchanged.
  - A fan that fits its lane is no longer clipped.
- **Footer (3D tables):**
  - The usual turn line and instructions are visually hidden; they stay for screen readers. Messages, the computer's TOUCH story and proofs still show.
  - Whose turn it is shows on the plates: the active plate glows gently (no animation with reduced motion).
  - The controls are a three-column row: Hint, a large central "Call TOUCH" on one line (bright gold when it can be pressed), and Discard / Pass.
- **Verification (run here):**
  - typecheck and build pass; unit tests 229/229; e2e 72/72. The arc test now expects -2°, 0° and 2°.
  - Emulated 360x800 screenshots (club table) were checked by eye, before and after drawing a card. Taps on every top card and its corners hit the right pile (0 misses).

## 2.0.10 — TOUCH button skins
- **Skins:** the "Call TOUCH" button has five earned skins besides the unchanged classic one: Leather (stitched, gold spade outline), Gold coin, Golden ace (ace-of-spades card), Amethyst (faceted crystal, gold spade) and Champion crown (gunmetal, crown with laurels). They are drawn in CSS and inline SVG (no images), on the 3D pill, the landscape round button and the flat button.
- **Unlocks (local achievements):**
  - Leather: ten wins against the computer (`ten-wins`).
  - Gold coin: 25 correct TOUCH calls in total (`touch-master`, new lifetime counter `touch-correct-calls-v1`).
  - Golden ace: the existing Expert win (also still unlocks the royal table).
  - Amethyst: online rating tier A, recorded when a round result or "My progress" shows tier A (`tier-a`).
  - Champion crown: first place in an official tournament. There are no system tournaments yet, so it is marked "coming soon" and cannot be earned.
- **Settings → Table & cards:** a new "TOUCH button" group under "Card back" with live previews. A locked skin opens the lock note with its condition and a disabled "Buy – coming soon" button; no payment exists. The choice is saved in `touch-preferences-v1` and falls back to classic if its achievement is missing.
- **Verification (run here):** typecheck and build pass; unit tests 232/232 (three new skin/achievement tests); e2e 73/73 (new skins test; the progress count is now 2 / 9). Emulated screenshots of all six skins on the 3D table (360x800) and the landscape round button were checked by eye; the 3D pill uses slightly smaller words when a skin's emblem is shown so "Call TOUCH" fits. Not checked on a physical phone.

## 2.0.14 — the picked card stands out
- On the owner's soft 720p phone a thin 2px ring around the picked card was hard to see, and on photo tables (cards drawn at under half size) it was below one screen pixel.
- The picked card now gets a thick bright gold ring with a dark inner line, a warm gold wash over the whole card and a slow pulse (no pulse with reduced motion). All of it is drawn inside the card, as the other table marks are. On photo tables the ring is thicker in table units so it reads at the same size on screen.
- **Verification (run here):** typecheck and build pass; unit tests 232/232; e2e 73/73. Emulated 360x800 screenshot of the Mahogany table with a drawn card picked, checked by eye; the corner index stays readable. Not checked on a physical phone.

## 2.0.15 — light graphics for slower phones (2D and 3D)
- **Settings → Table & cards → Graphics:** Auto (default), Full, Light, with a line saying which is on. `?lite=1` / `?lite=0` in the address force it for side-by-side checks.
- **Auto** turns light on for a 720p-class phone (at most 720 physical pixels across at a pixel ratio of 1.5 or more, e.g. Redmi 13C at 360 CSS px x 2) or for 2 GB of memory or less (`navigator.deviceMemory`). Desktop windows at ratio 1 stay on full.
- **Light draws less, plays the same:** one soft shadow per card instead of stacked edges and wide blurs; no backdrop blur behind panels and dialogs; no drop-shadow filter on a dragged card; no blur on the waiting-room photo; no opening-deal animation and no win wave (move flights stay).
- **Light 3D:** on the photo tables the piles are laid with scale only (the earlier `?skew=0` mode), so cards stand upright and are resampled less. Perspective size and placement are kept; flights and drags still use each pile's real transform.
- **Verification (run here):** typecheck and build pass; unit tests 233/233 (new `weakDevice` test); e2e 74/74 (new light-graphics test: automatic on a 360x800 ratio-2 phone, no opening deal, zero skew, a single card shadow; off on a desktop window; Light chosen in Settings persists). Emulated full-vs-light screenshots of the Mahogany table at 360x800 ratio 2 checked by eye. Not checked on a physical phone; whether it looks better on the Redmi itself needs the owner's eye.

## 2.0.16 — light 3D keeps the table's perspective
- Owner feedback on a Redmi 13C: in light graphics the upright (unskewed) tableau cards looked staggered diagonally along the lanes, while full graphics sat neatly on the table. Light graphics now keep the skew; the rest of light mode is unchanged (simple shadows, no backdrop blur, no opening deal or win wave).
- In light graphics the picked card's ring no longer pulses (a still ring is one less animated layer for a weak WebView).
- The table now repaints twice after it settles (at 320 ms and 1.2 s), so stray marks left by slower flights are cleared too. The owner still sees stray dots in the Android app (not in the website) on that phone; the cause is not confirmed here and may be the phone's Android System WebView.
- **Verification (run here):** typecheck and build pass; unit tests 233/233; e2e 74/74 (the light test now expects skewed piles). Not checked on a physical phone.

## 2.0.18 — the Cloudflare site can use the online rooms
- The site is now also served from Cloudflare (Worker `touch`, static assets) at `https://touch.gilmilberg1.workers.dev/TOUCH/`, built from `touch/v2-milestone-1` on every push. Checked here: `/` redirects to `/TOUCH/`; the page is served `no-cache` and the hashed assets `public, max-age=31536000, immutable`.
- The rooms server accepts requests from that origin (CORS), and the client turns online play on there too. GitHub Pages keeps working unchanged; the APK still loads github.io until the move is finished.
- **Verification (run here):** typecheck, client and rooms builds pass; unit tests 233/233. Online play from the Cloudflare address needs the Render deploy of this commit; checked after the push (see below if recorded).

## 2.0.19 — the game moves to Cloudflare; progress comes along
- **Website:** `gilmilberg1.github.io/TOUCH/` now forwards every visitor to `https://touch.gilmilberg1.workers.dev/TOUCH/`. On the way it hands over the browser's TOUCH entries (progress, achievements, settings, online name, saved game) in the address fragment, which is never sent to a server. The new site stores them only if it has no TOUCH data yet and the page came from the old site, so a crafted link cannot overwrite a player's data. A room, watch or tournament link keeps its fragment.
- **Android app:**
  - The app now loads the Cloudflare address.
  - On its first start it opens the old address once with `?move=1`, which forwards to the new one with the app's saved data; later starts go straight to Cloudflare. If the old address is gone, it skips the handover.
  - Older installed apps are not forwarded, since they would open the new address in the browser; they keep using github.io until updated.
- **Links:** sharing, privacy policy and `og:url` use the new address. The APK download link still points to GitHub Releases. It must move before the repository becomes private.
- **Verification (run here):**
  - Typecheck and build pass; unit tests 236/236 (three new handover tests); e2e 74/74 (the shared-result text now expects the new address).
  - A Playwright run serving the built site at both addresses checked the handover: stats, settings and language moved, the room fragment was kept, and a second handover did not overwrite the new site's data.
  - The APK is built by CI and has not been installed on a device here.

## 2.0.20 — the APK downloads from the Cloudflare site
- `npm run build:cloudflare` adds the newest release's `TOUCH.apk` at `/TOUCH/downloads/TOUCH.apk`, served `no-cache` with the APK content type. The lobby's "Download for Android", the README and the old site's 404 page link there.
- While the repository is public the build uses the public release address. Once it is private, the Cloudflare build needs a read-only `GITHUB_TOKEN` build variable; without it the site still deploys, only without the APK.
- The Cloudflare build runs alongside the Android workflow, so a push that changes the app shell serves its APK from the next push on.
- **Verification (run here):** typecheck and build pass; unit tests 236/236; the related e2e tests pass; the script added the 7.5 MB APK locally.

## Midnight Cup public exhibition

The lobby and `#event=midnight` open a scheduled rehearsal heat each minute, with one human seat and three labelled bots. The Frankfurt service checks the cutoff, runs the abbreviated final using the game engine, and stores its result in SQLite. Registered players can resume on the same device. Win the final to reveal and equip Midnight Laurel. Simulated semifinals advance the registered player. Unfinished heats award the final to the bot after one hour. The event is separate from ranked matches and private tournaments.

Verified the registration deadline, second-seat rejection, bot and human wins, replay protection and all 104 cards. The browser test registers, reloads, plays a real final move against the local fixture server, and equips the reward after winning.

## Collectible card backs

Ten additional vector card backs are available in settings. These are stylized interpretations of the reference images.

## 2.0.35 — Wallet artwork

The lobby wallet uses a green leather card case. Prices, rewards and the wallet balance use the stamped T coin, with additional engraving at 32px and above. The production build and all 274 unit tests passed. Local Chromium checks at 360 × 800 verified the four-digit balance, accessible button name and shop opening in Hebrew and English. The reward artwork was rendered separately using the reward badge markup.

## 2.0.36 — Lobby wallet silhouette

Removed the circular surround from the lobby wallet button. Verified the production build and the wallet button at 360 × 800 in Hebrew and English, including a four-digit balance and opening the shop.

## 2.0.37 — TOUCH stamp on the wallet

Added a gold T with the coin's diamond tip to the front of the lobby card case. Verified the production build and the wallet opening at 360 × 800 in Hebrew and English.

## 2.0.72 — Unified Daily Streak cards

Integrated the five supplied PNGs byte-for-byte in the Club's Daily Streak panel. The existing cycle selects the face, completion check and available glow. Day seven always carries the royal face and crown. Day numbers are rendered as text.

The production build and all 304 unit tests passed. Local mobile Chromium checks covered 320, 360, 390 and 430 CSS pixels, English and Hebrew, all three royal states, and opening the daily dialog. The 390px capture with seeded progress is in docs/screenshots/daily-streak-cards.png.
