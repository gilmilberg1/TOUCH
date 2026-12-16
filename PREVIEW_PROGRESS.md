# Preview handoff

Branch preview only. Baseline 731de30, version 2.0.116. Review PREVIEW_PLAN.md. Refresh origin preview, inspect git status and the latest commits before resuming.

- DONE 0. Confirmed the four concepts with the owner. The active category should have an illustrated icon and gold underline on both screens.
- DONE 1. 2.0.117. Skins.tsx, StorePage.tsx and boutique.css share illustrated categories. Collection supports filters and preview without equipping. Build, rooms build, 320 unit, 3 collection and 2 wallet browser tests passed. Checked Hebrew 390 and English 320 locally.
- DONE 2. 2.0.118. StorePage.tsx renders the real daily offer and set contents. SetCase.tsx draws the case with a hinged lid and pull tab. Production and rooms builds and both local wallet tests passed. Reviewed mobile 320 and 390.
- DONE 3. 2.0.119. TableGallery.tsx provides 2D and 3D groups, a sample deal, swipes, thumbnails and a full preview. Production and rooms builds, two wallet tests and the new table browsing test passed. Reviewed both modes at 320 and 390.
- NEXT 4. Animate SetCase in TouchPack.tsx. Keep server-confirmed contents, skip, later and reduced motion. Test pending packs and review Render availability.

Render target https://touch-preview.onrender.com/TOUCH/ . The environment currently denies direct Render access. Check again before reporting deployment. Production and APK workflows target a different branch.
