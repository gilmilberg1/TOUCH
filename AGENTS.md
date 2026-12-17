# Agent instructions
Read TOUCH-RULES.md first: the owner's standing rules, which apply to every change.
Read SPEC.md, RULES.md, ARCHITECTURE.md, DESIGN.md, TEST_PLAN.md and DEVELOPMENT_STATUS.md. RULES.md v2 normative. Follow START_PROMPT.md: milestone 1 only unless explicitly authorized for later milestones. No backend, online multiplayer, PWA, native apps, advanced audio or full localization. Minimal dependencies, focused tests, concise reports. English code comments and public API documentation. Preserve unrelated files. Run relevant tests/build, update DEVELOPMENT_STATUS.md with actual results and limitations. Never invent verification. Push and deploy only as described under "Owner's standing rules".
## Git identity and privacy
Work exclusively in gilmilberg1/TOUCH. Never modify global Git configuration or unrelated repositories. For agent-controlled commits use repository-local author and committer name gilmilberg1 and verified GitHub-provided noreply email for that account. Verify both identities before committing. Never include personal emails, OS usernames, machine names, credentials or absolute local paths in committed files or metadata. Do not bypass mandatory platform attribution. If environment controls identity, report limitation and verify metadata before publishing; stop if personal information would be exposed. Push only to this repository, as described under "Owner's standing rules".

## GitHub Pages deployment

Pushes to `touch/v2-milestone-1` trigger the authorized Pages deployment. Keep the workflow gated on the test suites and production build. Publish only the generated `dist` artifact through the `github-pages` environment. Keep build permissions at `contents: read` and grant `pages: write` and `id-token: write` only to the deployment job. Use the checked-out commit for the build indicator and verify the app and worker under `/TOUCH/`. See README.md for manual runs and repository settings. Changes to visibility, billing, default branch and deployment providers require separate authorization.

## Owner's standing rules (several agents work in parallel)

These rules come from the repository owner and apply to every agent. Where they differ from the lines above, they take precedence.

- **Branch:** work and push only on `touch/v2-milestone-1`. Never merge into `main`.
- **Push:** pushing is authorized. When a piece of development is finished and verified, push without asking.
- **Before every push:** `git fetch origin touch/v2-milestone-1` and merge it, because other agents push to the same branch. Never force-push over their work.
- **Version:** bump the version on every push that changes what players get (code, styles, assets, workflows) with `npm version <x.y.z> --no-git-tag-version` (the next 2.0.x, after fetching, so two agents do not take the same number). About shows this version instead of a commit. Tell the owner the new version after every such push.
- **Documentation-only pushes** (`*.md`, `docs/**`): push without a version bump. Pages and the APK workflow skip them, since agents read these files straight from the branch.
- **After pushing code:** check that the Pages and Android APK workflows succeeded, and report it.
- **Purchases:** never buy anything or start a paid plan on the owner's accounts unless the owner asks explicitly and confirms more than once that they really want it.
- **Secrets:** never ask the owner to paste keys, tokens or passwords into the chat. Use the platform's secure credential flow.
- **Design:** do not make visual changes that were not asked for.
- **Replies:** answer the owner in Hebrew, short and practical.

## Hosting move to Cloudflare Pages (in progress)

- **Goal:** the owner wants the repository private, and free GitHub Pages needs a public repository, so the site moves to Cloudflare Pages (free; no purchases).
- **Cloudflare project:** Worker `touch` (static assets, Workers Builds), connected to this repository on `touch/v2-milestone-1`; address `https://touch.gilmilberg1.workers.dev/TOUCH/`.
- **Cloudflare build:**
  - build command `npm ci && npm run build:cloudflare`, deploy command `npx wrangler deploy` (reads `wrangler.jsonc`, assets in `cloudflare/`), production branch `touch/v2-milestone-1`;
  - `scripts/cloudflare-dist.mjs` serves the game under the same `/TOUCH/` path, redirects `/` there, and writes `_headers`.
- **Caching:** the page itself is `no-cache`, so every opening checks for a new version and updates reach players at once. The hashed files in `/TOUCH/assets/` are cached as immutable.
- **One commit per update:** a new version never mixes old and new files, so a code change and its version bump go in one commit. If a service worker (PWA) is ever added, push code and the cache-version bump as two separate commits.
- **Order of the move:**
  1. The owner connects the Cloudflare Pages project and shares its address.
  2. Point the APK (`android/TableActivity.java` `REMOTE_HOST`/`REMOTE_URL`) and the links in `src/ui/App.tsx`, `index.html` and `public/404.html` to it, and serve the APK download from Cloudflare.
  3. Verify the site, the online rooms and a new APK.
  4. Only then may the owner make the repository private, and the GitHub Pages workflow be retired.
- **Never make the repository private before steps 1–3**, because the site, the APK download and installed apps would break.

## Release preparation
Read [RELEASE_PLAN.md](RELEASE_PLAN.md) before release work. Start at HANDOFF and update the active task, verification, blockers and next step for each small change.
