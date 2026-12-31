# Cyberpunk meta deck search — 2026-11-12

**Recommendation: [stock RRY Detonate](rry-detonate.txt).** It won 123/192 games (64.1%) across the three full Tactical panels. Its records were 32/64 against RRY, 56/64 against BBG, and 35/64 against RRG. The best new brew led the bounded pilot, but no change showed a clear gain against stock RRY under full Tactical. The search evaluated 81 distinct legal lists in 6,560 games, with no invalid games. See the [per-seed evidence](evidence.json).

The objective is the mean game win rate against three fixed Constructed decks. Each matchup has the same weight. The search uses the local Cyberpunk engine and the 152-card structured catalog at repository revision `7d85db6d0b`. It searches 40-card decks with three Legends. The experiment does not use sideboards, hosted games, or human match data.

| Opponent | Frozen list |
| --- | --- |
| RRY | `authored-rry-detonate-gear-curve`: V, Dexter, Muamar |
| BBG | `meta-4b2g-towerfall-control`: Alt, Hanako, Jackie |
| RRG | `meta-4r2g-smasher-steel-dragon`: Adam Smasher, Padre, V |

The BBG and RRG lists also appear in the OpenSpiel bridge as tournament lists. The RRY list is the repo's Detonate fixture. Results apply to these versions of the archetypes.

Each random seed runs twice, with the candidate going first and second. All candidates in a stage share the same seed schedule against each rival. Mutations inherit the parent deck's pilot profile. Selection and confirmation use distinct seeds. The reported intervals for deck differences resample whole seed pairs within each matchup. A match stopped by automation counts in the denominator and cannot count as a win.

The first campaign tested 18 authored lists and 32 generated variants. It used Greedy to screen candidates and a bounded Tactical pilot (depth 1, 8 nodes, 6 branches) as a second selection signal. The selected RYG brew replaced three Industrial Assembly with three Synapse Burnout. Fresh results showed why the second pilot matters:

| List | Greedy (240 games) | Bounded Tactical (96 games) |
| --- | ---: | ---: |
| RYG + Synapse Burnout | 183/240 (76.3%) | 47/96 (49.0%) |
| Stock RYG | 186/240 (77.5%) | 39/96 (40.6%) |
| Stock RYB | 180/240 (75.0%) | 46/96 (47.9%) |

The bounded Tactical RYG brew won only 10 of 32 games against RRY. The second campaign screened 20 variants and 7 controls with extra RRY games. It then gave each matchup equal weight in the selection and confirmation stages. The selected list replaced Dexter with Royce in the RRY Detonate fixture. The 40 main-deck cards and the pilot profile stayed fixed for that comparison.

| Royce vs. stock RRY, on fresh seeds | Royce | Stock RRY | Royce lift (95% paired interval) |
| --- | ---: | ---: | ---: |
| Greedy | 99/144 (68.8%) | 96/144 (66.7%) | +2.1 pp (−2.1 to +6.9) |
| Bounded Tactical | 126/180 (70.0%) | 124/180 (68.9%) | +1.1 pp (−5.0 to +6.7) |
| Full Tactical | 29/48 (60.4%) | 32/48 (66.7%) | −6.3 pp (−18.8 to +6.3) |

The Royce swap beat the first RYG brew by 17.2 points under bounded Tactical (95% interval: +10.6 to +23.9). It did not establish an advantage over stock RRY. The bounded pilot gave Royce 28/60 against RRY, 53/60 against BBG, and 45/60 against RRG. Full Tactical gave Royce 6/16, 13/16, and 10/16, respectively.

The third campaign screened 11 new variants. **RRY Royce Huscle** led selection at 31/48. It keeps the Royce swap and replaces three Trauma Team Operatives with three Swordwise Huscle. It also led the fresh bounded Tactical panel at 103/144 (71.5%), with a winning record in all three matchups.

| Fresh bounded Tactical | RRY | BBG | RRG | Mean |
| --- | ---: | ---: | ---: | ---: |
| [RRY Royce Huscle](rry-royce-huscle.txt) | 28/48 (58.3%) | 39/48 (81.3%) | 36/48 (75.0%) | 103/144 (71.5%) |
| RRY Royce | 25/48 (52.1%) | 39/48 (81.3%) | 35/48 (72.9%) | 99/144 (68.8%) |
| [Stock RRY Detonate](rry-detonate.txt) | 24/48 (50.0%) | 37/48 (77.1%) | 35/48 (72.9%) | 96/144 (66.7%) |

Royce Huscle gained 4.9 points over stock RRY, with a 95% paired interval from −2.8 to +12.5 points. Its record was 48/72 going first and 55/72 going second. The bounded result supports testing the deck, but its interval does not rule out a tie or a small loss.

A separate full Tactical panel (depth 3, 48 nodes, 12 branches) reversed that ordering: Royce Huscle won 47/72 (65.3%), and stock RRY won 50/72 (69.4%). The paired lift was −4.2 points (95% interval: −13.9 to +5.6). Against RRY specifically, the brew fell from 28/48 under the bounded pilot to 10/24 under the full pilot.

The final panel kept Dexter and replaced only the three Trauma Team Operatives with three Swordwise Huscle. [RRY Detonate Huscle](rry-detonate-huscle.txt) won 43/72 (59.7%) against stock RRY's 41/72 (56.9%) on the same panel. The lift was +2.8 points (95% interval: −5.6 to +12.5). It gained one game against RRY and three against BBG, and lost two against RRG. This is the cleanest change to try next, but the panel did not establish a net improvement.

## Huscle confirmation — 2026-11-13

Stock RRY won 367/576 games (63.7%) and RRY Detonate Huscle won 361/576 (62.7%). The Huscle swap did not confirm the gain from the first panel. The loss against RRG outweighed the small gains against RRY and BBG.

| Opponent | Huscle | Stock | Huscle change (95% paired interval) |
| --- | ---: | ---: | ---: |
| RRY | 97/192 (50.5%) | 96/192 (50.0%) | +0.5 pp (−5.2 to +6.3) |
| BBG | 162/192 (84.4%) | 156/192 (81.3%) | +3.1 pp (−1.0 to +7.3) |
| RRG | 102/192 (53.1%) | 115/192 (59.9%) | −6.8 pp (−12.0 to −1.0) |
| Overall | 361/576 (62.7%) | 367/576 (63.7%) | −1.0 pp (−4.2 to +2.1) |

The full Tactical pilot used depth 3, 48 nodes, and 12 branches. The test used 96 fresh seed pairs per rival and deck, for 1,152 games. Both lists used the same profile and shared seeds within each matchup. No games were invalid. The overall interval is the primary comparison. The matchup intervals are individual estimates without adjustment for multiple comparisons. See the [frozen manifest](huscle-confirmation-manifest.json) and [per-seed results](huscle-confirmation-results.json).

## Panam River Overwatch — 2026-11-13

The [submitted list](panam-river-overwatch.txt) passed Constructed validation with 40 main-deck cards and 4 green / 2 yellow RAM. The test used the exact list, with generic full Tactical for Panam River and the established Tactical profiles for the reference decks.

| Opponent | Panam River | Stock RRY |
| --- | ---: | ---: |
| RRY | 9/48 (18.8%) | 24/48 (50.0%) |
| BBG | 27/48 (56.3%) | 42/48 (87.5%) |
| RRG | 16/48 (33.3%) | 28/48 (58.3%) |
| Overall | 52/144 (36.1%) | 94/144 (65.3%) |

Each deck played 24 fresh seed pairs against each rival. All 288 games completed. The paired difference was −29.2 percentage points, with a 95% interval from −38.2 to −19.4. This panel measures generic Tactical play for the submitted list. It leaves open how a pilot tuned for Panam, River, and Overwatch would perform. See the [frozen manifest](panam-river-manifest.json) and [per-seed results](panam-river-results.json).

## Panam River pilot comparison — 2026-11-13

The tuned pilot won 52/192 games (27.1%). Generic full Tactical won 78/192 (40.6%). Both pilots used the exact Panam River list, the same full Tactical search budget, and 32 fresh seed pairs against each fixed opponent. No games were invalid.

| Opponent | Tuned | Generic | Tuned change |
| --- | ---: | ---: | ---: |
| RRY | 8/64 (12.5%) | 15/64 (23.4%) | −10.9 pp |
| BBG | 30/64 (46.9%) | 42/64 (65.6%) | −18.8 pp |
| RRG | 14/64 (21.9%) | 21/64 (32.8%) | −10.9 pp |

The tuned pilot prioritizes Overwatch and Sandevistan on Panam, uses River to install Faceplate on himself, and changes mulligans and ability scoring. Focused tests verified the three Gear placements. The combined changes lost 13.5 percentage points overall (95% paired interval from −20.8 to −6.3). Keep generic Tactical for this list. This test measures the changes together. See the [frozen manifest](panam-river-pilot-manifest.json) and [per-seed results](panam-river-pilot-results.json).

## Individual Panam River pilot changes — 2026-11-13

Each pilot played the exact submitted list for 48 games against each of the three fixed rivals. The five pilots shared 24 fresh seeds per rival, with one game going first and one going second for each seed. All 720 full Tactical games completed.

| Pilot | RRY | BBG | RRG | Overall | Change vs. generic (95% paired interval) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Generic Tactical | 9/48 | 23/48 | 21/48 | 53/144 (36.8%) | — |
| Panam Gear placement | 11/48 | 22/48 | 20/48 | 53/144 (36.8%) | 0.0 pp (−5.6 to +6.3) |
| River Faceplate play | 8/48 | 20/48 | 18/48 | 46/144 (31.9%) | −4.9 pp (−9.0 to −1.4) |
| Mulligan | 9/48 | 22/48 | 21/48 | 52/144 (36.1%) | −0.7 pp (−6.9 to +5.6) |
| Ability scoring | 9/48 | 24/48 | 20/48 | 53/144 (36.8%) | 0.0 pp (−2.1 to +2.1) |

Panam Gear placement prefers Panam for Overwatch, Sandevistan, and Mandibular Upgrade. River Faceplate play prefers River for normal placement and uses the same free Gear choice override as the combined pilot. The mulligan variant keeps hands with at least one Unit that costs four or less and one card with a Sell tag. Ability scoring enables Tactical's existing ability-aware scoring. The earlier combined pilot also protected core Gear from sales. That separate rule was outside this comparison. Intervals are individual paired estimates without adjustment for multiple comparisons. See the [manifest](panam-river-individual-pilot-manifest.json) and [per-seed results](panam-river-individual-pilot-results.json).

## Reproduce the experiment

From `submodules/cyberpunk/tools/ai-runner`, with the workspace dependencies and Bun installed:

```sh
bun src/meta-deck-cli.ts --seed meta-nov12-v1 --workers 10 --out /tmp/meta-v1.json
bun experiments/meta-deck-refine.ts --input /tmp/meta-v1.json --out /tmp/meta-v2.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/full-tactical-manifest.json --out /tmp/meta-v2-full.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/royce-followup-screen.json --out /tmp/meta-v3-screen.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/royce-followup-full-tactical.json --out /tmp/meta-v3-full.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/huscle-ablation-manifest.json --out /tmp/meta-v4-full.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/huscle-confirmation-manifest.json --out /tmp/meta-huscle-confirmation.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/panam-river-manifest.json --out /tmp/meta-panam-river.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/panam-river-pilot-manifest.json --out /tmp/meta-panam-river-pilot.json
bun src/meta-deck-benchmark.ts --input ../../reports/meta-deck-search/panam-river-individual-pilot-manifest.json --out /tmp/meta-panam-river-individual.json
```

For the third campaign, take the first four decks by score from the screen and add `rry-royce` if it is absent. Set the manifest seed to `meta-nov12-v3/selection` and use eight pairs per rival. Freeze the selection winner, `rry-royce`, and stock RRY. Run the three lists with 24 pairs per rival and seed `meta-nov12-v3/holdout-tactical`. Use the first deck in the manifest as the challenger for paired comparisons.

Use `--discovery-pilot tactical-lite` to screen with the bounded pilot, and `--tactical-pilot tactical` to use the full pilot in selection and confirmation. The full pilot takes longer.
