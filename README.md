# TOUCH

TOUCH is a local card game with two-human and human-versus-computer play. North and South share eight tableau piles and eight foundations. Empty your personal piles to win. The rules reference is [RULES.md](RULES.md).

## Run the game

Use Node.js 22 or 24 and npm. From the repository root, run:

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. To play on a phone on the same Wi-Fi as the development computer, run `npm run dev -- --host 0.0.0.0` and open the printed **Network** URL on the phone. In a cloud workspace, use its shared desktop or a configured HTTP preview instead.

Choose a local two-player round or play against the computer, then select an AI difficulty. The game and AI run locally; the AI uses public board information only. If its bounded search is inconclusive, retry it with a larger search instead of treating uncertainty as proof that no foundation route exists.

Drag a card, or select its rank and tap the destination. Selecting a covered tableau card picks up the chain starting there. A narrow table adds a scroll control when a pile outgrows its lane. Keyboard players can use Tab, Enter or Space, and Escape. The rulebook is available during play.

Use **Settings → Table color** to choose emerald, navy blue, burgundy red or slate. The choice remains active for the current visit, including new rounds.

A player can choose **Call TOUCH**, select the disputed move and demonstrate a route. **Reset proof** returns to its public baseline. **Submit proof** asks the engine to adjudicate. An inconclusive search keeps the demonstration and offers **Retry search** with a larger budget.

## Verify

```sh
npm test
npm run typecheck
npm run build
npx playwright install chromium
npm run test:e2e
npm run bench
npm run simulate -- --games 25 --seed 1 --move-cap 1200 --budget 10000 --north easy --south normal
```

Browser tests start their own development server. To use an installed Chromium, set `TOUCH_CHROMIUM` to its executable. Playwright renders both initial and crowded boards at five viewport sizes. Four representative [screenshots](docs/screenshots/) are kept with the source.

The simulation runs seeded AI-vs-AI rounds and reports wins, draws, incomplete games, search uncertainty, move caps, repeated public positions and decision latency. `--seed` sets the first seed; `--north` and `--south` accept `easy`, `normal`, `hard` or `expert`.

To play the production build locally after building:

```sh
npx vite preview --host 0.0.0.0 --port 4174 --strictPort
```

## Engine API

- `createGame(seed)` starts a reproducible round. `applyAction` applies a live move, chain, draw, discard or blocked-turn pass.
- `getPlayerView` returns visible cards, pile counts and the redacted action log. `findFoundationRoute` and `findChainTransfer` take public positions and distinguish an exact witness, exhaustive absence and an inconclusive search.
- `callTouch` accepts an optional live-action history index. `demonstrate` applies one atomic move under the disputed player's public permissions. `finishProof` resolves the submitted demonstration and can be retried with a larger budget after an inconclusive result.

DEVELOPMENT_STATUS.md records verification and the provisional edge policies.

## GitHub Pages

Every push to `touch/v2-milestone-1` triggers the Pages workflow. It installs the locked dependencies, runs the engine, integration and Chromium tests, type-checks the code, builds the game and uploads `dist`. The deployment job publishes the tested artifact to the `github-pages` environment. The seven-character revision beside the current mode identifies the build.

The production path is `/TOUCH/`, including the bundled game worker. Open that path when using Vite preview. The development server still serves the game at the root.

In repository **Settings → Pages**, the publishing source is **GitHub Actions**. Enabling Pages on a private repository requires an eligible account plan and repository permissions. If the environment has deployment branch restrictions, it must allow `touch/v2-milestone-1`. The successful deployment job reports the site URL.

The workflow declares `workflow_dispatch` for manual runs targeting the development branch. GitHub exposes that trigger only once the workflow file exists on the default branch. While the file exists only on the development branch, use **Actions → an existing push run → Re-run all jobs** to redeploy that revision.

### Android APK

Download the [signed Android build](https://github.com/gilmilberg1/TOUCH/releases/latest/download/TOUCH.apk) on an Android 8 or newer device with an up-to-date Android System WebView. Open the download to install; it updates an installed 2.0.9 or later in place. The app opens the hosted table and falls back to its bundled copy of the game, card artwork and worker when offline. The lobby's Download for Android link points to the same permanent address.

### Private rooms

Run `npm run build`, `npm run rooms:build`, then `npm run rooms:start` to serve the game and its two-player room service. A player can create a private room, share its invitation link and resume after reconnecting. Room state is stored in SQLite for 24 hours. Public use requires deploying this server behind HTTPS with persistent storage.

To package the current checkout, run `npm ci`, `npm run build`, then `android/build.sh /tmp/TOUCH-unsigned.apk` with JDK and Android SDK platform/build-tools 35 installed and `ANDROID_HOME` set. Releases are automated: `.github/workflows/android.yml` runs on every push to `touch/v2-milestone-1` and on manual dispatch. It sets version code 9 + the workflow run number (version name 2.0.<code>), builds and packages the app, signs it with the existing key from the `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` Actions secrets, refuses to publish unless the signing certificate SHA-256 matches the 2.0.9 certificate, and publishes the APK as the latest GitHub release.
