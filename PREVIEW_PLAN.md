# TOUCH preview design plan

Read PREVIEW_PROGRESS.md first. The owner selected all four concepts and the illustrated Skins category strip in both screens. Work on preview only. No production push, deployment workflow, purchase or merge to a live branch. Follow the repository identity and version rules. Fetch and integrate origin preview before editing and check again before every push. Never force push. Update the handoff with each independent commit. Keep game logic, permissions, prices, ownership and the moving navigation intact.

1. Collection and shared menu. Use ivory and gold with emerald type, the player's equipped look, illustrated backs, faces, tables and chips in one row plus Deals in the shop. Show full-color art, corner locks, equipped check, filters, try-on, purchase or achievement routes and an explicit equip action.
2. Shop. Keep daily timing, affordability, discounts and confirmation. Give the offer a bright themed scene. Show sets in pairs with coordinated cases and actual contents. Show owned credit and preview before purchase.
3. Tables. Share illustrated 2D and 3D selectors between collection and store. Use the actual flat surfaces or perspective scenes, a sample deal, navigable thumbnails and a larger preview. Respect mode, ownership, saved choices and item deep links.
4. Opening. Reuse the case design after confirmed purchase. Animate the seal, hinged lid and staggered purchased items. Provide a set action, individual choice, later, skip and reduced motion. Preserve interrupted rewards and never repeat a purchase.

## Verification
Use npm run build, npm test and relevant Playwright coverage including the rooms wallet suite. Review Hebrew and English on narrow screens and landscape. Check the published preview commit and Render if reachable. Local screenshots are evidence of a local build only. Wait for approval after the preview.

## Owner review after 2.0.120
5. Simplify browsing. Keep the illustrated menu, move large previews and secondary information behind a tap, remove duplicate table presentations and reduce decorative chrome. Preserve both table modes, the purchase flow, set opening and swipe navigation in details. Verify the compact layouts and push only to preview.

## Approved direction 1 — Luxury Minimal

This revision supersedes the light browsing design. Work on preview only.

- 5. Store and collection. Deep pine background, small illustrated categories with a thin gold active line, no visible page title or default try-on. Show two columns of actual products without panels. Name and price in the shop, name and subtle status in the collection. Put actions and unlock information inside the item dialog. Use TOUCH buttons in both languages. Keep the real catalog, pricing and pack flow.
- 6. Tables and final review. Use a compact 2D / 3D switch and one grid per page. Move the deal and swipe controls into item details. Verify narrow Hebrew, English, landscape, selection, filters, table navigation and the wallet flow. Publish to preview only and wait for the owner.

## Owner review after 2.0.122

Keep the pine galleries, TOUCH buttons label and single tap for details. Work only on preview.

7. Model six distinct small 3D tables for the gallery. Use transparent offline renders with materials derived from the corresponding playable rooms. Keep actual playable backgrounds inside details. Check both grids and mobile sizes.
8. Owner correction after 2.0.123. Retire the generic models. Use clipped layers of the real room art with its original surface, trim, seating and emblems. No new emblems, feet or room screenshot tiles.
9. Restore the moving lobby selection in both screens. Slide a shared gold marker between the illustrated categories and a small selector between 2D and 3D. Check quick reversals, Hebrew, English, resizing and reduced motion.
10. Feature the daily offer in a crafted gold frame with its real price, saving and countdown. Keep the remaining sets compact with smaller coordinated cases. Check all daily product types, set ownership and the purchase flow.

After each checkpoint refresh the remote, push only preview and record the next action in PREVIEW_PROGRESS.md. No live release without approval.

## Compact galleries after 2.0.126

Use the new owner reference for the dark green surface, small illustrated menu, gold selection, ownership and 3D table miniatures. Work on preview only.

11. Compact browsing. Reduce shared menu and gaps, use denser responsive grids for card backs, faces, TOUCH buttons and tables, and tighten the deals page. Keep readable names and prices, the full tile as the hit target, existing filters, focus links, navigation motion and full detail sheets. Count visible items on short phones. Keep six perspective tables in view on common portrait phones.
12. Table art and validation. Match the separate angled tabletop illustrations in the supplied reference. Carry the surface finish and trim of each of the six rooms into its own illustration. Keep game artwork in the preview dialog. Verify both languages, narrow and wide layouts, category transitions, ownership, prices, wallet and pack behavior. Attach local screenshots. No live changes without approval.
