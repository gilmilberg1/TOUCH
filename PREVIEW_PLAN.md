# TOUCH preview design plan

Read PREVIEW_PROGRESS.md first. The owner selected all four concepts and the illustrated Skins category strip in both screens. Work on preview only. No production push, deployment workflow, purchase or merge to a live branch. Follow the repository identity and version rules. Fetch and integrate origin preview before editing and check again before every push. Never force push. Update the handoff with each independent commit. Keep game logic, permissions, prices, ownership and the moving navigation intact.

1. Collection and shared menu. Use ivory and gold with emerald type, the player's equipped look, illustrated backs, faces, tables and chips in one row plus Deals in the shop. Show full-color art, corner locks, equipped check, filters, try-on, purchase or achievement routes and an explicit equip action.
2. Shop. Keep daily timing, affordability, discounts and confirmation. Give the offer a bright themed scene. Show sets in pairs with coordinated cases and actual contents. Show owned credit and preview before purchase.
3. Tables. Share illustrated 2D and 3D selectors between collection and store. Use the actual flat surfaces or perspective scenes, a sample deal, navigable thumbnails and a larger preview. Respect mode, ownership, saved choices and item deep links.
4. Opening. Reuse the case design after confirmed purchase. Animate the seal, hinged lid and staggered purchased items. Provide a set action, individual choice, later, skip and reduced motion. Preserve interrupted rewards and never repeat a purchase.

## Verification
Use npm run build, npm test and relevant Playwright coverage including the rooms wallet suite. Review Hebrew and English on narrow screens and landscape. Check the published preview commit and Render if reachable. Local screenshots are evidence of a local build only. Wait for approval after the preview.
