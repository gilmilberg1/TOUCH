# Preview handoff

Branch preview only. Baseline 731de30, version 2.0.116. Review PREVIEW_PLAN.md. Refresh origin preview, inspect git status and the latest commits before resuming.

- DONE 0. Confirmed the four concepts with the owner. The active category should have an illustrated icon and gold underline on both screens.
- DONE 1. 2.0.117. Skins.tsx, StorePage.tsx and boutique.css share illustrated categories. Collection supports filters and preview without equipping. Build, rooms build, 320 unit, 3 collection and 2 wallet browser tests passed. Checked Hebrew 390 and English 320 locally.
- DONE 2. 2.0.118. StorePage.tsx renders the real daily offer and set contents. SetCase.tsx draws the case with a hinged lid and pull tab. Production and rooms builds and both local wallet tests passed. Reviewed mobile 320 and 390.
- DONE 3. 2.0.119. TableGallery.tsx provides 2D and 3D groups, a sample deal, swipes, thumbnails and a full preview. Production and rooms builds, two wallet tests and the new table browsing test passed. Reviewed both modes at 320 and 390.
- DONE 4. 2.0.120. TouchPack.tsx animates SetCase, a ribbon, light and staggered purchased items. Wallet records the set theme in the pending pack. Skip, later, reduced motion, individual use and use set covered. Production and rooms builds, 320 unit tests, six focused UI tests and four wallet and daily browser tests passed locally. Checked narrow portrait, landscape and desktop screenshots. After adjusting page widths the production build and all three boutique tests passed again. No physical device test.

Render target https://touch-preview.onrender.com/TOUCH/ . The environment currently denies direct Render access. Check again before reporting deployment. Production and APK workflows target a different branch.

- DONE 5. 2.0.121. Both galleries now use pine, unframed artwork, detail actions on tap and localized TOUCH buttons. The Casino design retains its existing item ID. Production and rooms builds, three collection and two wallet tests passed locally. Reviewed corrected contrast and the narrow Hebrew category row.
- DONE 6. 2.0.122. Skins and StorePage share compact 2D and 3D controls. TableGallery now offers arrows and horizontal swipes in details only. Confirmation locks navigation. Local production and rooms builds, 320 unit tests, six UI tests and four rooms tests passed. Rebuilt and repeated all three boutique tests with filter coverage after adjusting landscape navigation. Reviewed local Chromium screenshots at widths 320, 390, 844 and 1440 in Hebrew and English across the set. No physical device check. Live branches untouched.

## Review of 2.0.122

- DONE 7. 2.0.123. Rendered six transparent WebP assets with Blender 4.3 using scripts/store/render-tables.py. TablePicture preserves the real room and sample deal in details. Local build and three boutique browser tests passed including all six assets, swipe and packs. Reviewed the Hebrew mobile grid.
- DONE 8. 2.0.124. Removed the Blender assets and generator. TableMiniature clips seating, surfaces and front trim from each original room. Checked against all six sources and reviewed the 390px grid. Production build and three boutique tests passed.
- DONE 9. 2.0.125. Removed the overrides hiding the existing lobby animation. A single moving gold marker tracks the category widths and the 2D and 3D control slides in both directions. Production build and three focused Playwright checks passed. Rechecked direction, resizing, quick reversals and reduced motion with explicit Hebrew and English assertions.
- DONE 10. 2.0.126. StorePage and boutique.css use a gold daily frame with the actual offer, strike price, time and smaller set cases. Landscape places sets alongside the offer. Widened the English TOUCH buttons tab on narrow phones. Local web and rooms builds, 320 unit tests and 13 browser tests passed. Rebuilt and reran five boutique tests after landscape changes. Verified partial ownership pricing and the six daily artwork variants using a local clock. Reviewed local mobile, landscape and desktop screenshots and a browser recording. No physical device test.

## Compact galleries

- DONE 11. 2.0.127. boutique.css shows three items a row on phones (four from 520px, five in landscape), a shorter category menu, smaller 2D and 3D switch and filters, and a lower daily frame with three sets a row. At 360 by 640 the shop shows six card backs instead of four, all eight TOUCH buttons and all five 3D tables for sale; Skins shows all six 3D tables. Checked Hebrew and English at 360, Hebrew at 390 and English landscape at 844 by 390.
- DONE 12. 2.0.127. The owner sent the angled reference again. scripts/store/render-tables.py (Blender's Python module) models six standalone tables in that style and takes the felt, marble or wood, rim colour, inner line and spade badge from each playable room. src/ui/tables/*.webp replace the clipped room layers; details still show the real room with the sample deal. 321 unit tests, 91 main and 22 rooms browser tests passed locally (the boutique test now checks the new pictures).
- DONE Preview coins. On the owner's request the preview server sets TOUCH_TEST_COINS=1000000: a wallet below half is topped up again, so every item and set can be bought to watch the cases open. Production does not set it. Verified locally by buying a set and seeing the case.

## Item models

- DONE 13. 2.0.128. On the owner's request: the item sheet is a half-height sheet over the dimmed page with swipe and arrows between items of the same category, Try it on (the player's game with the item for five seconds), and a moving model for each kind (card dealt and turned with the player's own other side, TOUCH button spun like a coin, table turned in place from src/ui/turntables). The TOUCH pack shows the same models as the prizes rise. 321 unit tests, 91 main and 22 rooms browser tests passed locally.
- DONE 14. 2.0.129. On the owner's request: tab changes slide in from the tab's side over the receding old screen, the pill leads, and the new screen's items rise in one by one; reduced motion fades. 321 unit, 91 main and 22 rooms browser tests passed locally.
- OPEN The owner has not yet decided on converting the PNG images to WebP (about 8 MB smaller app).
- DONE 15 Light tab moves: compositor pill glide, short page fade, deferred page build (2.0.130).
DONE 16 The lobby as one sliding strip: kept screens, pill travelling with the screen, finger drag (2.0.131).
DONE 17 Swiping from every screen as easy as from Play (2.0.132).
DONE 18 Gold pill glides with the strip without shrinking (2.0.133).
DONE 19 Gold pill narrows to a true circle and opens again, within the strip's move (2.0.134).
DONE 20 2.0.135 TOUCH pack opening redone after the owner's reference images.
DONE 21 2.0.136 TOUCH pack case cut from the owner's reference images.
DONE 2.0.137 Live 3D TOUCH pack case: hinged lid, straightening camera, live light and particles.
DONE 2.0.138 Pack case interior matched to the open-case reference.
DONE 2.0.139 Gift box built from the owner's six pictures with coded light, suits and motes; 3D case removed.
DONE 2.0.140 Championship box, crown among the flying symbols, Ace and Champion coins with their own items.
DONE 2.0.141 Crown only in the championship box, rare red and black suits, a larger turning Champion coin, and #champion-box on the preview.
DONE 2.0.142 The TOUCH envelope for daily coins, items up to 350 coins and easy achievements, with gentler light; #envelope and #envelope-coins on the preview.
DONE 2.0.143 The splash and daily streak pictures as WebP, so the APK fits Cloudflare's 25 MiB limit.
DONE 2.0.144 An open or home-screen copy loads a newer version by itself when it opens or comes back, never mid-game.
DONE 2.0.145 Swipe to tear the envelope, press and hold the gift box, vibration at each stage; tap still opens.
DONE 2.0.146 The envelope tear follows the finger smoothly, and a dashed tear line with a notch shows where to swipe.
DONE 2.0.147 envelope tears as paper: strip peels at the finger and flies off; light along the cut.
DONE 2.0.148 TOUCH-RULES.md; version in /api/config; version.txt beside the APK.
DONE 2.0.149 envelope tear ends on the open picture (no flying strip); saved game state about 6x smaller.
DONE 2.0.150 gold event coin in the lobby after the owner's image.
DONE 2.0.151 monthly knockout cup (server, lobby coin, cup screen, admin test controls).
DONE 2.0.152 Shabbat and Yom Tov screen for players in Israel (Jerusalem times, lobby line, online closes 30 minutes before, 10-minute notice, cup pause on the same times).
DONE 2.0.153 One Hebrew font, slower table turn, smoother dragging on 3D tables.
DONE 2.0.154 Live updates: coins, settings, events and ratings change without a refresh.
DONE 2.0.155 Tutorial step 9: target below the card, both cards lit, one instruction.
DONE 2.0.156 Address switch ?faces=original|mix|club for the 3D tables' card faces.
DONE 2.0.157 Original card faces are the default on the 3D tables.
DONE 2.0.158 Left side piles fan out to the left, the mirror of the right.
DONE 2.0.159 A scrolled side pile glides back to its last card after release.
DONE 2.0.160 The last card of a side pile is pinned at the outer edge in every scroll position.
DONE 2.0.161 A side pile's slider reaches its first card on the 3D tables; the pinned last card is removed.
DONE 2.0.162 Name step for every player (Google suggestion, guest, old profiles, shared links).
DONE 2.0.163 Rename in Settings and a basic offensive-name filter (game and server).
DONE 2.0.164 Name filter checks each word on its own (real names pass, spaced-out curses are caught).
DONE 2.0.165 Darker Eclipse and Prism faces (near-black center, dimmer Prism frame).
DONE 2.0.166 Money items and prices in the store (app only, buying not connected; review at #money-store).
DONE 2.0.167 store review part 1: new prices, sold card faces with wins locks (server enforced, admin can give wins for review), daily offer up to 1500, new earnings, night palace prices, Rooms / From above table shelves.
DONE 2.0.168 premium 3D tables carousel (owner's prototype), light 3D tables on sheets and in the pack, Classic 2D row, round club and velvet pictures.
DONE 2.0.169 store review part 2: first-win wave back, My goal, weekly goal 3/5 days, missions against the computer, Shabbat-safe streaks, Deals opens with goal and offer.
DONE 2.0.170 a touch tap on a 3D table no longer closes its sheet at once; the price and state pill open the sheet too.
DONE 2.0.171 Google sign-in switch in the app, cutout fixes, money items on the website with the app line.
DONE 2.0.172 guided tutorial on the game's table (owner-approved patch), e2e run in a real browser.
DONE 2.0.173 fast drag of the drawn card onto a legal pile places it (game and tutorial).
DONE 2.0.174 tutorial that waits for a tap, four handling stages, first visit in the phone's language.
DONE 2.0.175 launch fixes 1 and 2 on the preview (unit 416, e2e 107, rooms 38 + 2 skipped).
DONE 2.0.176 the owner's board, five pages (unit 416, e2e 107, rooms 39 + 2 skipped).
DONE 2.0.177 the owner's board completed: same-hour numbers, device-error reports, new sheets, lobby picture, maintenance slider, one reply, launch list, last-seen, gliding pills, sheets that follow the finger.
NEXT Wait for the owner's review of the preview.
