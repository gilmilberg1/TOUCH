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

- NEXT 11. See PREVIEW_PLAN.md. Start with boutique.css and the collection tools in Skins.tsx. Measure mobile rows, label fit and scroll distance in both catalogs. Refresh preview before publishing.
- TODO 12. Replace the room silhouettes with the six separate reference-style tables. Validate builds, unit and targeted browser tests, take screenshots and check Render if reachable. Only push preview.
