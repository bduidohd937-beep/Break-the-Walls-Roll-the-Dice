# Economy recovery experiment — not approved balance

Compare main, existing PR #3 (zero starting gold) and existing PR #4 (zero starting gold plus reduced wallet) against the same current code. Candidate patches are applied only in temporary CI runners. No game source is modified in this PR.

Each variant runs all existing unit checks and six browser battles: stages 1–3, each with scripted manual UI deployment and built-in AUTO COM. Fresh ordinary profiles, default hero/facility levels; only stage unlock is seeded. Default 5X speed; reported times are wall-clock, not 1X real-play times. Manual input is a fixed script, not human skill; it polls every 100ms and differs from AUTO's existing 650ms tick. Results are descriptive single runs, not win-rate estimates. A defeat is recorded, not hidden. The approximate deployment notice count is not a definitive unit count.

The experiment is not a final balance decision. Candidate patches and historical tests are retained exactly. No original PR or main branch is modified.
