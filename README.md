# TOUCH

TOUCH is a local two-player card game. North and South share eight tableau piles and eight foundations. Empty your personal piles to win. The rules reference is [RULES.md](RULES.md).

## Run the game

Use Node.js 22 or 24 and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To play on a phone on the same Wi-Fi as the development computer, run `npm run dev -- --host 0.0.0.0` and open the printed **Network** URL on the phone. In a cloud workspace, use its shared desktop or a configured HTTP preview instead.

Drag a card, or select its rank and tap the destination. Selecting a covered tableau card picks up the chain starting there. A narrow table adds a scroll control when a pile outgrows its lane. Keyboard players can use Tab, Enter or Space, and Escape. The rulebook is available during play.

The opponent can choose **Call TOUCH**, select the disputed move and demonstrate a route. **Reset proof** returns to its public baseline. **Submit proof** asks the engine to adjudicate. An inconclusive search keeps the demonstration and offers **Retry search** with a larger budget.

## Verify

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
npm run bench
```

Browser tests start their own development server. To use an installed Chromium, set `TOUCH_CHROMIUM` to its executable. Playwright renders both initial and crowded boards at five viewport sizes. Four representative [screenshots](docs/screenshots/) are kept with the source.

To play the production build locally after building:

```sh
npx vite preview --host 0.0.0.0 --port 4174 --strictPort
```

## Engine API

- `createGame(seed)` starts a reproducible round. `applyAction` applies a live move, chain, draw, discard or blocked-turn pass.
- `getPlayerView` returns visible cards, pile counts and the redacted action log. `findFoundationRoute` and `findChainTransfer` take public positions and distinguish an exact witness, exhaustive absence and an inconclusive search.
- `callTouch` accepts an optional live-action history index. `demonstrate` applies one atomic move under the disputed player's public permissions. `finishProof` resolves the submitted demonstration and can be retried with a larger budget after an inconclusive result.

DEVELOPMENT_STATUS.md records verification and the provisional edge policies.
