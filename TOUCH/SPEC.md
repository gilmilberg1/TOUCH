# TOUCH — product specification
Build a premium competitive two-player solitaire web game inspired by Russian Bank. Current release: browser-based human versus computer, plus local two-human play. English UI initially; keep strings centralized for future Hebrew RTL. No accounts or paid services. Desktop and mobile touch support are required. Future online multiplayer and native apps are explicitly deferred.

## Milestones
1. Deterministic engine, rules, challenge state machine, scoring, tests.
2. Premium responsive board, original SVG cards, pointer and keyboard controls, local play, minimal menu and results screen.
3. AI with Easy, Normal, Hard and Expert levels; complete playable matches; final verification.

Menu: Play Computer, Local Play, Rules, Settings (motion and challenge duration where permitted). Results: winner, score, duration, moves, successful challenges, rematch and menu. Match options: single round, first to 100 or 300. No dead buttons. Save unfinished local games and settings using versioned browser storage if feasible within milestone 3; core gameplay takes priority. No advanced statistics or interactive tutorial.

Done means complete human-vs-AI and local rounds, all core tests passing, production build passing, mobile and desktop usability verified, no critical known bugs. Do not start milestone 4.
