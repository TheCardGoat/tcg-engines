# Riftbound expert v4: remaining Irelia–Yi loss

This follows [v3](expert-bot-v3.md) in PR #4525. The ordinary expert retains
full private-state access and a total budget of 2,048 native reducer calls.
The separate review planner and its tactical helpers remain available.
These results cover the local native engine, not hosted matches or human-level
expert play.

## Loss analysis

The target is Xeno Irelia in p1 against Ekpilot Master Yi, seed **458789**.
V3 lost **4–8**. The unchanged full action trace has SHA-256
`b3523d54cd2accc7d47bcd39ed54294a4568c8e3c3bc2bb619ac2d8b7c670717`.
The first 31 actions are retained in `tools/reference/irelia-458789-opening.ts`;
the regression test checks their hash and replays every action through the reducer.

At the start of turn three, Irelia has four ready runes, a ready Tideturner,
and Stellacorn Herder in hand. The recorded opening makes these errors
(indices are zero-based):

| Action | Recorded decision | Consequence |
| --- | --- | --- |
| 12–20 | Moves Tideturner into an empty battlefield, then spends two Energy on Discipline. | The temporary Might does not change the unopposed conquest. Herder remains in hand. |
| 21–24 | Taps the other two runes and casts En Garde after conquest. | It spends the Energy that could develop Herder on more temporary Might. |
| 25–31 | Recycles a Calm rune, accepts Irelia's ready trigger, then ends the turn without another move. | The readiness is unused, temporary Might expires, and permanent rune capacity falls from four to three. |

Tideturner then trades with Lonely Poro. Herder arrives on turn five instead
of turn three. By the end of turn nine, Irelia has no units. The early score
lead therefore does not measure a sound opening.

The search stopped at optional triggers and overvalued temporary Might and
readiness in unfinished branches. Its short horizon also undervalued newly
played exhausted units. Merely declining the ready trigger did not fix the
opening: an intermediate probe still spent Discipline instead of playing Herder.

## Strategy changes

- Optional target triggers can be legally declined in the no-response projection.
  The normal search can still accept and pay for them. Unfinished resolutions
  cannot outrank evaluated alternatives just because their costs have not resolved.
- Distinct intended root actions and a pass/end-turn alternative are retained in the beam.
  Two funded actions can start with the same rune command; they must not be
  merged solely on that first command.
  Completed own-turn plans are kept when deeper expansion would waste a resource.
- Quiet unfinished plans are checked through native turn cleanup. The ordinary
  search reserves up to `min(beamWidth * 21, maxNodes / 4)` calls for this work;
  every payment, failed attempt, projection, and cleanup call shares the same budget.
- Deployed units receive a five-point development bonus per unit relative to
  the opponent. This reuses the existing review evaluator's coefficient and
  values units whose next activation lies outside the short search horizon.

There are no deck-name, card-name, or seed conditions in the policy. Combat
pumps, optional payments, movement, and equipment development remain searchable.
This remains a bounded heuristic; it can miss combinations beyond its beam and horizon.

On the exact turn-three prefix, v4 taps four runes for Energy, plays Herder,
conquers with Tideturner, declines the optional ready payment, and ends the turn.
It keeps Discipline and all four runes. A second recorded Akali opening now
keeps Discipline instead of buffing an exhausted Tideturner without a useful
follow-up. The prior test that demanded that buff has been corrected.

## Development regression

The first candidate fixed Irelia but changed the known Azir–Rengar case, seed
524309 in p2, from an 8–5 win to a 4–8 loss. The shared beam deduplicated plans
by their first actual command. In ordinary search, separate intended plays
can share the same initial rune payment, so this removed distinct continuations.
At the recorded turn-four prefix, the faulty selection recycled a ready rune
before collecting all five Energy for Accelerate. The new native-action
regression requires the champion to be paid and enter ready, preserving Energy
capacity until all five runes have been tapped. Retaining the intended root
action fixes that collapse; the Azir rematch wins
**8–3**. The existing reinforcement fixture now checks a full native turn and
forbids feeding the soldier to Rengar throughout, allowing a paid Scuttle Crab
deployment before the soldier moves to reinforce it.

The first batch was stopped after nine completed games when the known Azir
regression was found. Seeds 917519 and 1048583 were retired. That incomplete
batch is excluded from final results; its archives remain in `stopped-validation`.

## Validation design

The five fixtures retain exact published quantities: Gorica Akali, Ekpilot
Master Yi, Prismaticism Rengar, Squirtle Azir, and Xeno Irelia. Their official
sources were reopened for this run:
[Singapore](https://playriftbound.com/en-us/news/organizedplay/singapores-top-decks/)
and [Los Angeles](https://playriftbound.com/en-us/news/organizedplay/los-angeles-top-decks/).
No deck substitutions were made.

V3 is frozen in `tools/reference/bot-v3.ts` from commit `3255676332`. Its contents
were compared with that commit after removing the provenance comment and
normalizing import paths. Both policies use the current, unchanged native rules
and shared helper modules. V1 remains the frozen shallow opponent at 48 calls,
depth one, beam width one. These are paired comparisons against that same
opponent, not v4-versus-v3 head-to-head matches.

Unused seeds **1310719 and 1572869** were fixed before the final run. Each policy
plays 40 games: five mirrors per seed plus all ten unordered cross-deck pairs
across the two seeds, with both candidate seats. Development rematches are
reported separately and excluded from the fresh sample.

Source fingerprints:

- V4: `bd6e2f7f136425141a92a16e573ed6457e964bcb144940770d625b10fceb2454`.
- Frozen v3: `e10f5dcd5f576151ff02c98205bdfaf8513e3e455e53f134af95f2d6a5a8d6b6`.
- Frozen shallow v1: `1f4cf03de2114a8d798948583000c1228dc65e45ee95ba69557b627a4fc9702e`.

## Known-case results

All scores put the candidate first. The six v4 rematches and the frozen v3
target-loss control were independently checked against their archived native
replays, configurations, and action hashes. No execution errors occurred.

| Candidate / opponent | Seat | Seed | V3 result | V4 result |
| --- | --- | --- | --- | --- |
| Irelia / Yi, remaining loss | p1 | 458789 | 4–8 | **8–0** |
| Irelia / Akali | p1 | 16381 | 8–2 | **8–0** |
| Irelia / Rengar | p2 | 32749 | 8–3 | **8–2** |
| Irelia / Yi, original loss | p1 | 32749 | 8–3 | **8–0** |
| Yi / Yi opening | p2 | 2027 | 8–2 | **8–1** |
| Azir / Rengar equipment | p2 | 524309 | 8–5 | **8–3** |

The five non-target v3 scores are the previously verified v3 development
results. The target v3 loss was rerun here and reproduced the original action
hash exactly. The final v4 target win takes 189 commands and has trace hash
`1ee7198f0f3d47b509f7b4408cd2c7f6a70a6cc06028ee7ad59eb5abb7068644`.
The full-game audit confirms Herder is played on turn three before Tideturner's
conquest. The Azir audit confirms an accelerated champion deployment on turn four.

All seven development archives use runtime/catalog fingerprint
`5ed2335abc1a1aee874a0f0602ee58c0cc6f9e0f9c4562391196ad788de127fa`.
Evidence is under `v4/final-development`, including `verification.json` and
human-readable per-decision audits for the target and Azir games.

The final code passes **102 tests in 11 focused files**, the engine TypeScript
check, package build, and scoped formatting/lint checks. Tests cover the exact
remaining-loss prefix, permanent development, conservation of cards and runes,
optional triggers, legal paid movement, effective Power costs, equipment setup,
useful combat pumps, deterministic decisions, and input immutability. Full-turn
fixtures allow 30 seconds of wall time because they run several bounded
decisions; the per-decision reducer budget is unchanged.

## Fresh-seed results

| Policy | Games | Wins | Losses | Execution/replay failures |
| --- | --- | --- | --- | --- |
| V4, 2,048 calls | 40 | **40** | 0 | 0 |
| Frozen v3, 2,048 calls | 40 | **39** | 1 | 0 |

V4 wins all eight cases for each of the five decks, all twenty cases in each
candidate seat, and all twenty cases for each seed. The paired result is one
improvement and zero regressions. Irelia p1 against Akali at seed 1310719 changes
from **3–8** to **8–4**. The new trace hash is
`89713cdf4af91e46b695b263768ec6dd9c0083d5cc0baae2c500e983a3066e65`.

All 80 games ended normally and passed the runner's exact replay check. The
manifest's final source check confirms the policy did not change during the
batch. The independent verifier also passes all **80 archived replays**, checking
configurations, action hashes, unique identities, and exact final states against
the same source and runtime fingerprints listed above. Results and verification
are in `v4/fresh-validation/summary.json` and `verification.json`.

No final-sample result was used to tune the policy. This finite sample
against one shallow opponent does not establish general tournament strength.

## Reproduce

From `submodules/riftbound/packages/engine`:

```sh
node tools/bot-validation.ts
node tools/bot-validation-summary.ts
node tools/bot-validation-verify.ts
vp test run src/bot*.test.ts src/engine.test.ts src/choices.test.ts src/combat-outcomes.test.ts src/actions-search.test.ts src/query-scope.test.ts
vp exec tsc -p tsconfig.json --noEmit
vp pack
```

Generated reports remain local under `reports/expert-oracle/v4/`. The validation
manifest records source hashes, decks, seeds, budgets, and expected jobs. The
independent verifier checks every archive's configuration, action hash, winner,
score, and exact serialized native replay. It also requires a complete run,
unique game identities, one runtime fingerprint, and an unchanged candidate source.
