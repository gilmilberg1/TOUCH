# TOUCH

Competitive two-player solitaire. Read AGENTS.md, RULES.md and START_PROMPT.md for the v2 rules and milestone boundaries.

## Engine verification

Use a supported Node.js LTS release and npm.

```sh
npm ci
npm test
npm run build
npm run bench
```

The build command runs the strict TypeScript check. The benchmark measures bounded search on seeded openings and crowded positions.

## Engine API

- `createGame(seed)` starts a reproducible round. `applyAction` applies a live move, chain, draw, discard or blocked-turn pass.
- `getPlayerView` returns visible cards, pile counts and the redacted action log. `findFoundationRoute` and `findChainTransfer` take public positions and distinguish an exact witness, exhaustive absence and an inconclusive search.
- `callTouch` accepts an optional live-action history index. `demonstrate` applies one atomic move under the disputed player's public permissions. `finishProof` resolves the submitted demonstration and can be retried with a larger budget after an inconclusive result.

DEVELOPMENT_STATUS.md records verification and the provisional edge policies.
