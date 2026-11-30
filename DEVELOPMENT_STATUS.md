# Development status

- [x] Milestone 1 v2 engine and automated tests
- [ ] Milestone 2 premium UI and local play
- [ ] Milestone 3 AI and complete-game verification

## 2026-11-30 — Milestone 1

The engine is based on the v2 specification revision `d8b3952`. It covers seeded setup, atomic moves and witnessed chain transfers, the reserve draw gate, drawn-card turns, shortest public foundation routes, and actor-specific TOUCH submission, rollback and transfer. Round results cover wins, provisional repetition draws and unresolved setup.

- `npm test` passed 30 tests across two files. Initial verification exposed two incorrect fixture expectations and an ES2023 method incompatible with the ES2022 target. These were corrected before the final run.
- `npm run build` passed the strict TypeScript check.
- `npm run bench` completed. Timings are from one run in the development environment. Crowded cases used 11 measured iterations after warmup.

| Search case | Result | Expanded positions | Timing |
| --- | --- | ---: | --- |
| 32 seeded openings | 20 found, 12 no route | Up to 32 | 17.09 ms total |
| Crowded board requiring opponent loading | Found, cost 2 | 2 | 0.28 ms median, 0.70 ms max |
| Crowded 36-card board, foundation | Unknown at default cap | 10,000 | 315.82 ms median, 444.33 ms max |
| Same board, reduced cap | Unknown | 32 | 1.22 ms median, 1.84 ms max |
| Same board, two-card chain | Found, cost 3 | 8 | 0.26 ms median, 0.35 ms max |

An unknown result leaves a submitted proof unresolved and spends no allowance. The caller can retry with a different budget. The crowded case demonstrates why later interactive callers need to schedule large searches outside the interaction path. Serialization is deferred.

## Provisional edge policies

- A tied deal that exhausts stock yields an explicit unresolved setup with its current piles. The engine assigns no winner.
- A blocked player may explicitly pass with empty stock and waste, no drawn card, no directly playable reserve and an exhaustively absent public foundation route. The default repetition policy draws on the third identical stable turn boundary, including active player and wrong-call counts. Callers can change or disable the threshold. This policy does not establish that every reachable line is blocked.
- Chain witnesses use atomic tableau placements. They may temporarily rearrange other tableau cards if the exact intended final layout is restored. Structurally possible Ace placements remain challengeable in live play.
- The engine accepts a disputed live-action index during the turn. By default it uses the latest route segment. A live segment that already completed or can still complete a public shortest route at the same cost defeats a challenge. An incomplete submission counts as a wrong call. A budget cutoff leaves the proof pending.
- The drawn phase tests foundation placement by the drawn card itself. Discard immediately changes the active player. A discard that bypasses a drawn-card foundation stays challengeable until the new active player makes an accepted action. Ordinary discards create no such window.
- Correct proof rolls back from the disputed decision through the interruption. A violating draw at the end of the disputed segment goes to waste, including after recycling or later placement. Other actions in the rolled-back suffix are restored with their piles; a player may remember a card from a later undone reveal. Proof shows only the public baseline and stops at a concealed reserve reveal. An authoritative replay can reveal a reserve successor only after proof retention.
- Exact proof controls, concealed-reveal interactions, pass eligibility and the repetition threshold remain open for owner confirmation.

The local checkpoint is titled `Implement TOUCH v2 deterministic engine`. The next milestone requires a separate task.
