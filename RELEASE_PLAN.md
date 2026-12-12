# TOUCH release preparation

## HANDOFF

Read this section first. Work only in gilmilberg1/TOUCH on `touch/v2-milestone-1`.
Fetch and merge that branch before editing and again before every push. Review AGENTS.md,
RULES.md and the latest DEVELOPMENT_STATUS.md entries. Preserve parallel work.
Start with the first unfinished item below. If interrupted, check the current diff and
GitHub runs before repeating work. A local pass does not confirm deployment.

## Current Status

- Version 2.0.80. Code published. Cloudflare verification blocked by workspace proxy.
- Version 2.0.81 (owner request outside this checklist): club deck with large indices on the 3D tables; see DEVELOPMENT_STATUS.md.
- Version 2.0.82: section 5 done, the coached first Easy game (`src/ui/Coach.tsx`). Local checks passed; not yet checked on a real phone.
- Version 2.0.83: sections 6 (playing table), 7 (wallet) and 8 (settings) done. Unit 317/317, main e2e 83/83, rooms e2e 19/19, build. Not checked on a real phone.

## Next Task

9.1 Release checks: confirm the live version after the push, then 9.2 (Android build, install and play) and 9.3 (owner's study with five new players).

## Development Rules

- Use TODO, IN_PROGRESS, DONE or BLOCKED. Mark the current item before working on it.
  Keep each independently testable change small. Update this handoff and DEVELOPMENT_STATUS.md
  with files, results, outstanding problems and the next step for every change.
- Run focused tests, typecheck and production build. Capture UI at 360x800, 390x844,
  844x390 and 1440x900. Check Hebrew RTL, English, touch, keyboard and reduced motion.
- Recheck the remote, integrate concurrent edits and retest. Bump the next 2.0.x patch
  with npm version --no-git-tag-version in the same commit as player-facing work.
  Push each verified change. Never force push. Documentation-only pushes need no bump.
- Check Cloudflare /TOUCH/, Pages and Android APK runs for the code commit.
  Record actual outcomes in a documentation follow-up. Investigate failures before
  dependent work. Leave unverified items open and identify the blocker.
- English comments and docs. Preserve all ten lessons, game rules, skins, saves, online
  play, events, daily deal, streaks, achievements, accounts, server API and economy.
  No hints in competitive or daily games. Use the existing game engine and public view.

## Task Checklist

### 0. Handoff
- DONE 0.1 Create this checklist and link it from AGENTS.md. Publish before any code.

### 1. First visit
- BLOCKED 1.1 Detect first visit and store local progress.
- BLOCKED 1.2 Present a welcome in the existing visual language.
- BLOCKED 1.3 Offer learn and skip actions. Preserve invitations and saves.
- BLOCKED 1.4 Resume interrupted learning.
- BLOCKED 1.5 Replay from Learn.
- BLOCKED 1.6 Verify both languages and mobile sizes.

### 2. Table tour
- BLOCKED 2.1 Dim the actual table except the current focus.
- BLOCKED 2.2 Explain the win condition.
- BLOCKED 2.3 Introduce the reserve.
- BLOCKED 2.4 Introduce stock and waste.
- BLOCKED 2.5 Introduce shared tableau piles.
- BLOCKED 2.6 Introduce foundations.
- BLOCKED 2.7 Show progress, back, continue and skip without covering relevant cards.

### 3. Hands-on play
- BLOCKED 3.1 Use deterministic engine positions isolated from results and rewards.
- BLOCKED 3.2 Practice descending alternating colors.
- BLOCKED 3.3 Practice ascending suited foundations.
- BLOCKED 3.4 Release a reserve card.
- BLOCKED 3.5 Teach mandatory shortest foundation routes and reserve priority.
- BLOCKED 3.6 Draw, discard and end a turn.
- BLOCKED 3.7 Explain mistakes and allow free retries.
- BLOCKED 3.8 Check understanding without giving away the answer.

### 4. Calling TOUCH
- BLOCKED 4.1 Stage a missed route by the computer.
- BLOCKED 4.2 Let the learner spot it.
- BLOCKED 4.3 Offer progressive hints.
- BLOCKED 4.4 Preserve the full existing TOUCH alarm, rays, dimming and timing.
- BLOCKED 4.5 Wait for the alarm, then coach one proof action at a time.
- BLOCKED 4.6 Explain turn transfer and the three wrong calls.
- BLOCKED 4.7 Test a different mistake independently.

### 5. First assisted game
- DONE 5.1 Start one Easy computer game without replacing saved difficulty.
- DONE 5.2 Offer help after ten idle seconds on the learner's turn.
- DONE 5.3 Explain rejected actions.
- DONE 5.4 Remind about mandatory moves.
- DONE 5.5 Explain a computer challenge.
- DONE 5.6 Fade assistance after successful actions.
- DONE 5.7 Allow immediate opt-out.
- DONE 5.8 Return to ordinary play. No extra coaching in other modes.

### 6. Playing table
- DONE 6.1 Improve active seat visibility.
- DONE 6.2 Clarify the opponent's last source and destination.
- DONE 6.3 Gold selection and slight lift.
- DONE 6.4 Improve rejection feedback.
- DONE 6.5 Improve small screen indices.
- DONE 6.6 Count remaining personal cards including drawn cards.
- DONE 6.7 Trim repeated text and prioritize the current action.
- DONE 6.8 Distinguish proof from live play.
- DONE 6.9 Show remaining incorrect calls.
- DONE 6.10 Check all table and card skins.

### 7. Wallet
- DONE 7.1 Scale the original stamped silhouette to 34x27 without a circle.
- DONE 7.2 Increase balance type to 13–14px.
- DONE 7.3 Provide a 44x44 minimum target.
- DONE 7.4 Adjust header spacing.
- DONE 7.5 Animate incoming coins subtly.
- DONE 7.6 Count up to confirmed balances only. Preserve all three currencies.
- DONE 7.7 Check long balances, loading and offline behavior.

### 8. Settings
- DONE 8.1 Group related settings visually.
- DONE 8.2 Separate sound and vibration.
- DONE 8.3 Preview card indices.
- DONE 8.4 Group graphics and orientation.
- DONE 8.5 Expose last move and beginner assistance.
- DONE 8.6 Reduce motion.
- DONE 8.7 Increase contrast.
- DONE 8.8 Link directly to learning and lessons.
- DONE 8.9 Organize language, account, privacy and version.
- DONE 8.10 Confirm preference reset. Preserve purchases, account, coins and progress.
- DONE 8.11 Verify local persistence and migration from existing settings.

### 9. Release checks
- TODO 9.1 Run regression, room and browser suites. Document exact results.
- TODO 9.2 Confirm live version, Android package build, installation and play.
- TODO 9.3 Human study pending. Five new players, at least four correct independent calls.
- TODO 9.4 Record final outcomes, limitations and remaining work.

## Completed Work

- 2.0.80 (4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7) Teach the TOUCH proof after the full alarm and let players solve a second case

- 2.0.79 (3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8) Practice foundation priority before reserve play without giving away the answer

- 2.0.78 (2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7) Spotlight reserve, stock, waste, shared piles and foundations in the guided tour

- 2.0.77 (1.2, 1.3, 1.4, 1.5, 1.6) Welcome new players and offer lesson resume in the lobby

- 2.0.76 (1.1) Remember the active tutorial lesson and identify first visits

- 0.1 Added RELEASE_PLAN.md and a discovery link in AGENTS.md.

## Verification

- c3680c5 pushed. 2.0.79 Android succeeded. 2.0.79 Pages started. Check 2.0.80 Actions.

- 2.0.80 IntroRound, Board, Tutorial, lessons, language, table.css and table browser test. 26 focused tests, both tutorial paths and production build passed. At 844x390 a panel covered the call button. Reserved footer space and completed the independent proof at all four sizes. The alarm timing and art are unchanged.

- 635f19d published. 2.0.77 Pages passed, 2.0.78 Android passed and Pages started. Check 2.0.79 Actions.

- 2.0.79 lessons.ts, Tutorial.tsx, language.ts, table.css, lessons tests and table browser test. 26 focused unit cases and the full guided browser flow passed. Production build passed. Checked retry and completion at all four sizes. The six existing engine exercises cover the other moves.

- 05062c9 pushed. 2.0.76 Pages and Android succeeded. 2.0.77 Android succeeded and Pages started. Verify 2.0.78 workflows.

- 2.0.78 Lessons, Tutorial, App, learning persistence, translations, table.css and table browser test. 24 focused unit tests, 2 browser tests and production build passed. Captured all six stops at four viewport sizes. Lesson IDs preserve progress as lessons are inserted. Android 2.0.77 passed.

- 2.0.77 pushed at 6315ad5. Check Actions and live deployment when available. 2.0.76 Android succeeded.

- 2.0.77 App.tsx, language.ts, table.css, e2e/learning.spec.ts and table.spec.ts. 306 unit tests, 4 browser checks and build passed. Checked local production captures at four target sizes. Corrected landscape medal overlap. Local optional APK packaging could not download the file. Android 2.0.76 succeeded.

- e72b1f3 pushed. Both Actions workflows started. Cloudflare live check blocked by the workspace proxy (403 in curl, tunnel failure in Chromium). This is not evidence of a deployment failure.

- 2.0.76 Tutorial.tsx, learning.ts and learning.test.ts. 306 unit tests and two tutorial browser tests passed. Production Cloudflare build passed. Optional APK download in the local packaging step failed. No layout change.

- Read branch 9066129 and checked checklist structure. Documentation only.

## Known Issues

- Android device testing and the five-player study require direct evidence.
