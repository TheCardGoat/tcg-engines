# Cyberpunk strategy research: 12-hour run

## Scope

The experiment uses the Cyberpunk local engine, its structured card catalog, and 18 authored deck lists. Three tournament lists form the original training and selection mixture. The other lists are included in the deck-specific studies and the later broad-deck training experiment. Opponents, policy versions, seed namespaces, and sample sizes are fixed before each final comparison. These results do not establish performance in hosted matches or against an unrestricted population of human players.

A paired seed block compares choices or policies using the same target deck, opponent deck, target seat, engine seed, and policy seed. For each block the target plays in both seats. Confidence intervals use the independent block as the sample, not each correlated game. The family-wise intervals for the final deck and move studies use the predeclared Bonferroni correction. Training-round claims also use a predeclared allocation across rounds. A confidence interval crossing zero for an intervention, or 50% for direct head-to-head play, is inconclusive; it does not prove that the choices are equal.

## Key findings

| Question | Result within the tested setup |
| --- | --- |
| Can learned play improve over the original champion? | Yes. Round 4 scored 57.08% against it in a fresh 3,600-game panel. Round 6 also beat its calibrated initializer. |
| Does broader deck training help? | Round 13 improved the average score against the same fixed champion opponents by 6.03 points across 18 lists; a separate expanded-action replication found +5.72 points. On the updated bridge it scored 53.26% directly against round 6 and 60.81% against the original champion. |
| Do deck specialists help? | Several beat the broad model, including Johnny, Yorinobu, Cyberpsychosis, Relic + Placide, and both Red/Yellow/Green and Red/Yellow/Blue low-cost on the expanded bridge. Other specialist comparisons were inconclusive. |
| Is the broad model always stronger than simple greedy play? | No. Its result depends on the list: it scored below greedy on Yorinobu and Johnny, but above it on Judy, Relic + Placide, Cyberpsychosis, and Hanako + Netdriver. These compare complete systems with different action encodings. |
| Should a player choose the first turn? | The broad model favored first on all 18 tested lists against the fixed opponent mix. The estimate averages both seats, and only one seat per block gets the choice. |
| Is there a universal mulligan rule? | Neither blanket keep nor blanket mulligan won conclusively for any of the 18 lists. The tests do not decide individual hands. |

The companion [player deck guide](cyberpunk-player-deck-strategies-2026-11-12.md) translates the findings into practical plans. Its card-based suggestions are separate from tested interventions.

## General learned-policy candidate

The starting champion has policy SHA-256 `70d8c53db918e06ea661523b8f52685dd6d78a4cd07a1675acfd85344f0a8bb5`. The first clearly improved conventional checkpoint, round 4 iteration 50, has policy SHA-256 `b4cadb4f10d036cfab63f00d37592592c1346a319491dd4ca68c9109a73ac25d`. In a new 3,600-game paired panel against the frozen champion, it won 2,055 and lost 1,545: 57.08%. Its conservative cross-round interval was 52.72%–61.45%. All games ended naturally.

The next verified candidate was selected from a run starting with that model plus a mulligan-only temperature. Round 6 iteration 40 has checkpoint file SHA-256 `6b5c72135dfa7546ea5a4135554b9362e1d326d65faabbc3b222314f8d85572a` and policy SHA-256 `1e2dabf863af32f3cec3ef2aa4a39657bce2ed3a9e996ee50d1f1da7a34bce27`. Against its frozen calibrated initializer on a new 7,200-game paired panel, it won 3,882 and lost 3,318: 53.92%, with a cross-round interval of 50.63%–57.20%. On the same panel it scored 60.88% against the original champion. The four round-6 comparisons contain 28,800 natural games and 3,600 paired seeds each.

**Selection-path limit.** The research trainer's selection games for round 6 uploaded the weights but omitted the mulligan temperature from the policy descriptor. Thus the selection panel evaluated an uncalibrated version of each candidate, although training and the final held-out tests used the calibrated policy. The selected checkpoint and the held-out candidate identities were frozen before the held-out games. The held-out result still measures the stated candidate, but its selection result does not measure that same policy. Later active experiments were stopped and restarted after the selection loader was corrected. The corrected loader passed tests for candidate and opponent metadata, plus 18 actual games matched to direct checkpoint loading for each research model type.

**Integration limit.** These checkpoints require their recorded mulligan temperature. During this run, the local standard evaluation loader and bridge were updated to preserve and apply it; 36 complete local games had the same action trajectories as the expanded research bridge. This validates a bounded evaluation path, not every state or the training-resume path. No checkpoint has been promoted or deployed.

### Broad-deck candidate: independent replication

A separate fresh replication tested the round-13 broad-trained checkpoint against the round-6 candidate across all 18 authored lists, three fixed tournament opponent decks, and both target seats. Each target policy faced the same original-champion opponent with matched seeds. Across 21,600 independent seed blocks and 86,400 natural games, the broad model improved the average target score by 6.03 percentage points (cross-round adjusted interval +2.91 to +9.15). This independently supports a general gain for the specified balanced deck and opponent mixture. It is an average against a common opponent, not a direct head-to-head win rate or evidence that every deck improved. The per-deck results in this replication are exploratory unless independently confirmed. The selected checkpoint has file SHA-256 `90dc198ea26415a9bd5154e2a22faac17e511dae239184fdc7e24a291466d4b1` and policy SHA-256 `52302f351075dcc32cf86524c89ff891408a5492687ffa8aa2faa23d2dc672e9`; it requires its mulligan-temperature metadata, now supported by the local standard evaluation loader. No promotion was made.

A further independent replication used the unbounded Gig-adjustment research bridge for both models and their opponents. The broad model scored 5.72 points higher on the same equal-weight 18-list and three-opponent mixture (cross-round adjusted interval +2.53 to +8.92; 21,600 new matched blocks and 86,400 natural games). This supports transfer of the average gain to the expanded Gig-choice interface. The capped and expanded samples were not pooled; individual deck estimates remain exploratory unless separately confirmed.

## What the opening-hand tests show

The original model chose to mulligan in every one of 128 sampled openings; its keep probability was extremely small, though not mathematically zero. A fitted mulligan-only temperature increased exploration without changing weights. In an isolated 28,800-game test with 7,200 matched seed blocks and 14,400 verified identical prefixes, calibration alone changed the score by −0.10 percentage points, with a 95% interval from −3.30 to +3.10 points. It changed 769 opening decisions. The result is inconclusive. It does not explain the later training gain.

Three hand-composition keep rules also had intervals crossing zero in 28,800 matched games per rule. They are not established as general mulligan advice. The initial observation feature vector records aggregate hand counts but not the identity of each card or its cost/type combinations. An isolated richer-input approach passed baseline and privacy checks but had negligible measured contribution after its pilot; it was not scaled. A separate direct hand-decision head reached the predeclared pilot movement and ablation thresholds. Its fresh comparison against the matched control was inconclusive, as reported below.

## Controlled first-Legend interventions

The following effects force one first call when the fixed original model first chooses to call a Legend, then return control to the same model. They compare with the unchanged model, not with an ideal opponent or an optimal human. The intervals are family-adjusted.

| Target list | Forced first call | Score change | Interval |
| --- | --- | ---: | ---: |
| 4 Yellow / 2 Red Smasher tempo | River Ward | −10.02 points | −13.92 to −6.12 |
| 4 Blue / 2 Green Towerfall control | Hanako Arasaka | −5.10 points | −9.00 to −1.20 |
| 4 Red / 2 Green Smasher Steel Dragon | Padre | −7.21 points | −11.11 to −3.31 |
| Overwatch — Recharge Control | Hanako Arasaka | −13.35 points | −19.31 to −7.39 |
| Hanako + Netdriver | Hanako Arasaka | −11.93 points | −17.89 to −5.97 |

The first three tests use 7,200 seed blocks and 28,800 natural games each; the other two use 3,600 blocks and 14,400 games each. These tests show that those forced rules underperformed the original policy in the specified matchups. They do not identify the best replacement. Separate fresh studies compare all three first calls; only completed, independently verified contrasts enter the player guide.

## Other tests and limits

Several early-sale choices, Gig die choices, and changes from fighting a Unit to attacking the Gig area did not pass their predeclared exploratory selection gates. Their small development samples and wide intervals do not prove no effect. Further first-player, reverse-combat, sale-cost, and deck-profile comparisons use separate seed panels and fixed decision rules. A deck profile changes several heuristics at once, so a profile-level result cannot identify which specific instruction caused an effect.

In a small descriptive replay sample, 398 player appearances were reconstructed from exact legal actions and game seeds. These examples show what a fixed model did, not why it worked or whether another move was better. The guide uses card text and rules for practical play suggestions and labels controlled results separately.

## Reproducibility and validation

Each research run records the checkpoint and source hashes, selection rules, seeds, game termination reasons, worker weight handoffs, seat rewards, and update movement where available. Pilot gates check that ordinary and mulligan actions both move, that update mean KL stays at or below 0.01, and that no sampled state's KL exceeds 0.20. Full original training trajectories are not retained by every campaign, so audit conclusions for those runs rely on recorded per-seat actions and rewards rather than a complete replay. Exploratory screens and discarded or failed pilots are not reported as confirmed effects.

## Generalization across 15 additional lists

The original learned policy was compared with generic greedy on each of the 15 additional authored lists, with generic greedy on one of the three tournament lists as opponent. Each list used 3,600 independent seed blocks and 14,400 natural games. Two-sided intervals were adjusted for all 15 comparisons. The learned policy was higher on four lists, lower on seven, and inconclusive on four. This is evidence about these two fixed policies under this opponent mixture, not a deck ranking or a measure of the later candidates.

| List | Learned minus generic greedy | Adjusted interval, percentage points |
| --- | ---: | ---: |
| Overwatch — Recharge Control | −15.7 | −21.7 to −9.8 |
| Alt + Gears — Multiplied Economy | −18.1 | −24.0 to −12.1 |
| Yorinobu — Two Units for the Price of One | −22.7 | −28.7 to −16.7 |
| Cyberpsychosis + Deadman | −0.1 | −6.1 to +5.8 |
| Johnny — Fight, Ready and Steal | −26.0 | −31.9 to −20.0 |
| Hanako + Netdriver | +12.8 | +6.9 to +18.8 |
| Oda + Industrial Assembly | −11.2 | −17.2 to −5.2 |
| Judy — Top-of-Deck Discount | +18.3 | +12.3 to +24.3 |
| Relic + Placide | +10.9 | +4.9 to +16.8 |
| Relic + Smasher | −4.0 | −10.0 to +1.9 |
| Red/Yellow/Green — Low-Cost Value | −24.1 | −30.1 to −18.1 |
| Red/Yellow/Blue — Low-Cost Tempo | −24.8 | −30.7 to −18.8 |
| RRY — Steel Dragon on curve | +2.4 | −3.5 to +8.4 |
| BBG — Towerfall control | +24.4 | +18.4 to +30.3 |
| RRY — Detonate gear curve | +4.5 | −1.5 to +10.5 |

## Action-encoding diagnostic

Across 270 exactly replayed games on the 15 additional lists, the sampled legal actions contained 4,553 distinct canonical action strings in 26,591 states. In that sample, 127 output slots were each shared by more than one distinct action across different states; those shared slots accounted for 4,738 of 146,597 legal-action appearances. No sampled canonical action appeared in more than one slot, and no sampled entry needed a displacement from its basic hash. The shared rows can couple unrelated decisions during learning. This is a representational limit, not evidence that any particular game was decided incorrectly or that removing the aliases would improve win rate.

## First-player choice

For each of the three tournament lists, the experiment forced the target player to take the first turn or give it to the rival only when the target was offered that decision. The rest of the game used the frozen original learned policy. Each deck had 3,600 fresh seed blocks, both target seats, both choices, and three balanced opponents: 14,400 natural games. Each block had exactly one target-seat game where the target received the choice; the other seat game had no change in result.

| Target list | First minus second, averaged over both target seats | Family-adjusted interval |
| --- | ---: | ---: |
| 4 Yellow / 2 Red Smasher tempo | +13.17 points | +8.01 to +18.32 |
| 4 Blue / 2 Green Towerfall control | +9.71 points | +4.55 to +14.87 |
| 4 Red / 2 Green Smasher Steel Dragon | +16.82 points | +11.66 to +21.98 |

Because exactly one of the two target-seat games per block received the choice and the other had zero difference, the observed conditional effects at the choice were twice those displayed values. The fixed, conservative intervals in the table are for the prespecified both-seat average. The outcome supports taking the first turn for the tested policy and opponents; it does not establish that taking it is always best for other policies, decks, or formats.

## Follow-up model tests

Three further candidates completed their primary 7,200-game fresh panels. Each interval below uses the stricter predeclared cross-round correction. Their secondary controls also completed; they do not change the primary decisions.

| Test | Candidate W–D–L | Score | Cross-round interval | Decision |
| --- | ---: | ---: | ---: | --- |
| Separate hand head vs matched frozen-head training control | 3,545–0–3,655 | 49.24% | 45.68%–52.79% | Inconclusive |
| Higher-greedy training procedure vs round-6 initializer | 3,610–0–3,590 | 50.14% | 46.55%–53.73% | Inconclusive |
| Lower ordinary-action temperature vs unchanged round-6 initializer | 3,810–0–3,390 | 52.92% | 49.24%–56.59% | Inconclusive |

The lower-temperature comparison's ordinary 95% interval was 50.65%–55.18%, but it did not pass the stricter adjustment declared for the series of model tests. It is a candidate for more evidence, not a confirmed replacement. The hand-head comparison tests the two full training procedures with and without a learnable head. Its result does not prove that all hand-feature approaches are useless.

The broad-deck training candidate was tested on all 18 lists against the same frozen champion opponents, with the candidate and round-6 initializer each controlling the exact target list in both seats. Across 5,400 independent seed blocks and 21,600 natural games, its average score difference was +5.52 points. The predeclared cross-round interval was −0.39 to +11.43 points, so the aggregate result is inconclusive. The largest per-list differences were exploratory. Overwatch and Johnny were selected from that breakdown for a new independent confirmation; their earlier per-list estimates must not be presented as confirmed results.

A reverse-combat screen selected one rule for Towerfall control: when the original model chose a direct Gig attack and the same Unit had a legal fight, replace the first eligible attack with the lexicographically first legal fight. In 14,400 fresh natural games, the forced-fight arm scored 4.71 points lower; the family-adjusted interval was −9.87 to +0.45 points. This is inconclusive, and the forced target rule is not an optimal fight selector. The other two tournament decks did not meet the screen's predeclared selection gate. Separate simple early-sale-cost and high-versus-low Gig-value screens selected no rules for final testing; their wide intervals do not establish equality.

### Independent follow-up: Overwatch and Johnny

The first all-deck sample did not establish a broad overall gain. Its exploratory deck results led us to select Overwatch and Johnny for a new test; that selection used the earlier outcomes. On fresh seeds, each test used 3,600 matched blocks and 14,400 natural games, with the same three opponent lists and both target seats. The broad-trained model scored 12.28 percentage points above the round-6 model on Overwatch (multiplicity-adjusted interval +4.49 to +20.06) and 14.83 points above it on Johnny (+7.05 to +22.62). These support model improvement on those two lists under this opponent and simulator setup. They do not identify which individual choices caused the gain, prove improvement on all lists, or make a claim about human match results. Source, models, opponent and batches were independently verified in `round-19/target-0/holdout-verification.json` and `round-19/target-4/holdout-verification.json` within the research run.

The expanded action-slot experiment scored 51.75% against the round-6 initializer in 7,200 natural games; its cross-round interval was 48.00% to 55.50%, so the difference is inconclusive. Its bridge and checkpoint need a research-only loader, and its parity checks cover sampled states rather than every possible game.

Two independently trained deck specialists also beat the round-6 model in fresh matched tests against the same three original-champion matchups. Overwatch improved by 13.50 points (adjusted interval +5.80 to +21.20), and Johnny by 28.11 points (+20.41 to +35.81). Each test used 3,600 blocks and 14,400 natural games, both target seats. These are separate models; their model weights and setup are recorded under `round-17/target-0` and `round-17/target-4`. Their separate comparisons against the broad-trained model are reported below.

The game tests used an OpenSpiel bridge that stops listing Gig-adjustment choices after 32. A deterministic replay showed a state with 55 legal adjustments; one omitted choice was accepted by the engine. The results therefore apply to this limited action interface, and the AI may have missed legal plays. A separate research bridge removes the cap for new tests. This does not change the public game simulator or prove how often the limit affected prior results.

The Alt + Gears specialist improved by 11.96 points versus round 6 (adjusted interval +4.15 to +19.76) in another independent 3,600-block, 14,400-game test with the same opponent pool and both target seats. Its checkpoint and fixed setup are in `round-16/target-1/holdout-manifest.json`.

Protocol deviation: the round-17 written plan specified a learning rate of 0.03, while the recorded campaign manifests show 0.05 for both specialist models. The reported held-out comparisons evaluate the actual frozen checkpoints and remain valid as local tests of those checkpoints; they do not validate the originally specified 0.03 training recipe. The pilot and campaign manifests preserve the actual settings.

Two update-size experiments were inconclusive against round 6. The smaller-update candidate scored 50.50% (adjusted interval 46.59%–54.41%); the larger-update candidate scored 52.19% (48.28%–56.11%). Each result used 7,200 natural games. The initial training generation was matched, but these tests do not establish that either update size is better.

A later fresh comparison tested the Johnny specialist against the broad-trained candidate using the same opponent pool. The specialist scored 14.17 points higher (adjusted interval +6.18 to +22.15; 3,600 blocks, 14,400 natural games). This supports choosing that specialist for Johnny in this local setup. The comparison was planned after both candidates had shown gains; its game seeds were new. It does not prove superiority against other opponents or under the unbounded action bridge.

For Overwatch, the same fresh specialist-versus-broad test gave a 0.60-point difference (adjusted interval −7.39 to +8.58; 14,400 natural games). It does not establish which of those two candidates is stronger, even though both separately beat round 6.

For Alt + Gears, a fresh direct comparison favored its specialist over the broad candidate by 8.65 points (adjusted interval +0.89 to +16.42; 3,600 blocks, 14,400 natural games). The narrow lower bound and fixed opponent pool make the scope of this result important.

In a descriptive replay of 270 saved games from the original learned policy across 15 authored lists, the limit removed choices in 24 of 26,591 visited states, across 21 games. Across those states, 158 concrete version-1 moves and 139 distinct version-2 canonical choices were absent in total. The replay checked the recorded legal slots, followed the same semantic actions under both interfaces, and reproduced the original game outcomes. This sample was not designed to estimate the rate in all decks or player games, and it does not show that the omitted options would have changed those outcomes.

Among the 15 additional specialist tests, the Yorinobu — Two Units for the Price of One specialist scored 16.69 points above round 6 (family and cross-round adjusted interval +7.99 to +25.40). The Hanako + Netdriver specialist scored 5.65 points higher, but its interval was −3.05 to +14.36 and is inconclusive. Each result uses 3,600 matched blocks and 14,400 natural games. The Yorinobu specialist qualified for a separate fresh comparison with the broad model; its gain versus round 6 alone does not establish which candidate is best for that deck.

The Cyberpsychosis + Deadman specialist scored 20.56 points above round 6 (adjusted interval +11.85 to +29.26) in a separate 3,600-block, 14,400-game test. It qualified for a fresh comparison against the broad candidate. This is a deck-specific model result, not proof that any particular combo sequence caused the improvement.

The Oda + Industrial Assembly specialist scored 13.36 points above round 6 (adjusted interval +4.65 to +22.07) in a separate 3,600-block, 14,400-game test. It qualified for a fresh comparison against the broad candidate.

In the predeclared follow-up, the Yorinobu specialist scored 11.83 points above the broad model (adjusted interval +3.08 to +20.59; 3,600 blocks, 14,400 natural games). It is the stronger of those two candidates under the tested capped bridge and fixed opponent pool. The specialist entered this test because it had passed the separate round-6 comparison; the follow-up used new seeds and corrected for all 15 possible specialist comparisons.

In the corresponding fresh specialist-versus-broad tests, Cyberpsychosis + Deadman favored its specialist by 12.78 points (adjusted interval +4.03 to +21.53). Oda + Industrial Assembly showed a 3.33-point specialist advantage, but the interval was −5.42 to +12.09 and is inconclusive. Each used 3,600 matched blocks and 14,400 natural games. These follow-ups corrected for all 15 potential specialist comparisons and used new seeds after the round-6 screening tests.

The Judy specialist scored 5.08 points above round 6 (adjusted interval −3.62 to +13.79) over 3,600 blocks and 14,400 natural games. The result is inconclusive and did not meet the pre-set rule for a broad-model follow-up.

A separate comparison tested round 4 against the original champion on all 18 lists, using the same three original-champion opponents, both target seats and 3,600 matched blocks per deck. It found gains on the three tournament lists: +6.76 points for Yellow/Red Smasher (adjusted interval +0.72 to +12.81), +6.25 for Blue/Green Towerfall (+0.20 to +12.30), and +6.26 for Red/Green Smasher (+0.22 to +12.31). The other 15 per-deck intervals included zero. These results describe round 4 specifically and do not prove equal performance on the other lists.

The Relic + Placide specialist scored 23.51 points above round 6 (adjusted interval +14.81 to +32.22) in 3,600 matched blocks and 14,400 natural games. It qualified for a fresh comparison against the broad candidate.

A separate teacher-imitation experiment used the expanded Gig-choice bridge. The teacher could inspect full practice state, while the learner received only the acting player's filtered observation. A two-update pilot passed its movement and update-limit checks. The full run used 480 fresh teacher games, excluded non-teacher actions and zero-weighted non-target decision types; its worker hashes, teacher-seat labels, returns and update bounds passed audit. Its selected checkpoint scored 50.65% against round 6 in 7,200 fresh natural games on the same expanded bridge (adjusted interval 46.80%–54.51%). This is inconclusive and does not establish that the privileged-teacher procedure improved play. The checkpoint was not promoted.

The Johnny specialist's advantage over the broad model also held on the expanded Gig-choice bridge: +14.10 points (adjusted interval +5.75 to +22.44) in 3,600 fresh blocks and 14,400 natural games. Both target models and their fixed canonical opponents used the same expanded bridge. This is independent of the earlier capped-bridge test and still limited to the stated opponent pool.

The Yorinobu specialist's advantage over the broad model also held on the expanded Gig-choice bridge: +13.21 points (adjusted interval +4.86 to +21.55) in 3,600 new blocks and 14,400 natural games, against the same fixed opponent pool. This result is independent of the capped-bridge follow-up.

On the expanded Gig-choice bridge, Alt + Gears showed a 7.11-point specialist advantage over the broad model, but the adjusted interval was −1.23 to +15.46 in 14,400 natural games. This transfer result is inconclusive; the earlier capped-bridge comparison was positive.

The Cyberpsychosis + Deadman specialist also beat the broad model on the expanded Gig-choice bridge: +12.83 points (adjusted interval +4.49 to +21.18) over 3,600 new blocks and 14,400 natural games. This is separate from its capped-bridge result and uses the same fixed opponent pool.

The Relic + Smasher specialist scored 13.79 points above round 6 (adjusted interval +5.09 to +22.50) in 3,600 blocks and 14,400 natural games. A separate follow-up is testing it against the broad candidate.

The Red/Yellow/Green low-cost specialist scored 22.25 points above round 6 (adjusted interval +13.54 to +30.96) in 3,600 blocks and 14,400 natural games. It qualified for a separate fresh comparison against the broad candidate.

The Relic + Placide specialist then scored 16.44 points above the broad candidate (adjusted interval +7.69 to +25.20) in 3,600 new blocks and 14,400 natural games on the capped bridge. It qualified for a separate test on the expanded Gig-choice bridge.

A separate all-list test compared forcing a blanket keep with forcing a blanket mulligan under the broad model. All 18 family-adjusted intervals included zero; each list used 3,600 matched blocks and 14,400 natural games against the fixed opponent pool. This does not establish equal choices or answer which individual hands should be kept. The guide recommends judging the hand and the deck's early plan rather than applying an unproven blanket rule.

An independent test compares the broad model with a generic greedy controller against the same three greedy opponents, using the expanded Gig-choice bridge. On Yorinobu — Two Units for the Price of One, the broad model scored 15.96 points lower (family-adjusted interval −22.00 to −9.91) over 3,600 blocks and 14,400 natural games. On Overwatch, the 1.38-point difference had an interval of −4.67 to +7.42 and is inconclusive. The full 18-list results appear in the table below. The controllers use different action encodings; the result describes the whole tested systems, not a direct head-to-head match or a human skill comparison. It shows that the broad model's gains against the champion do not guarantee stronger performance against every opponent.

For Alt + Gears, the broad model scored 5.90 points below generic greedy against the same greedy opponents, but the adjusted interval was −11.95 to +0.14 points; this is inconclusive. The test used 3,600 blocks and 14,400 natural games on the expanded bridge, with the same interface limitations as the other greedy comparisons.

The Red/Yellow/Green low-cost specialist scored 11.83 points above the broad model (adjusted interval +3.08 to +20.59) in 3,600 new blocks and 14,400 natural games on the capped bridge. This follow-up used fresh seeds and corrected for all 15 eligible specialists. A separate expanded-bridge follow-up is reported below.

The Relic + Smasher specialist scored 8.57 points above the broad model in the fresh capped-bridge comparison, but the adjusted interval was −0.18 to +17.32 points over 3,600 blocks and 14,400 natural games. This is inconclusive, so the study does not establish which model is stronger for that list.

The Red/Yellow/Blue low-cost specialist scored 17.53 points above round 6 (adjusted interval +8.82 to +26.23) in 3,600 matched blocks and 14,400 natural games. It qualified for a fresh comparison against the broad candidate; this result alone does not establish whether it beats that candidate.

On the expanded Gig-choice bridge, the Relic + Placide specialist scored 17.53 points above the broad model (adjusted interval +8.71 to +26.34) in 3,600 new blocks and 14,400 natural games against the fixed opponent pool. This independent follow-up supports transfer of its earlier capped-bridge gain to the tested expanded interface.

The RRY Steel Dragon specialist scored 11.06 points above round 6 (adjusted interval +2.35 to +19.76) in 3,600 matched blocks and 14,400 natural games. It qualified for a fresh comparison against the broad candidate.

The broad-model first-player test is complete for all 18 lists. Taking the first turn when offered scored higher for every list, with all 18 family-adjusted intervals above zero. Each list used 3,600 blocks and 14,400 natural games against the three fixed original-champion opponents. The reported differences average both target seats; exactly one of the two target seats is offered the choice in each matched block. This is a tested default for that model and pool, not a rule for every matchup.

On the expanded Gig-choice bridge, the Red/Yellow/Green low-cost specialist scored 13.08 points above the broad model (adjusted interval +4.27 to +21.90) in 3,600 new blocks and 14,400 natural games. This independent follow-up supports transfer of the earlier capped-bridge gain within the fixed opponent pool.

A separate fresh Yorinobu specialist-versus-greedy system test gave −4.38 points (adjusted interval −9.53 to +0.78) over 3,600 blocks and 14,400 natural games. It is inconclusive. This does not establish that specialist training fixed the broad model's observed weakness because the two studies did not directly compare the learned models against greedy on the same games. Both comparisons include the v2 versus v1 interface difference.

An exploratory Yorinobu pilot raised the greedy-opponent training share from 50% to 80% and used the expanded bridge. Both updates were accepted, but the second changed the mulligan policy by only 0.000156 mean total variation, below the pre-set 0.001 pilot gate. The experiment stopped at the pilot; no full training or final comparison was run. The pilot was proposed after seeing the prior greedy results and is not an independent confirmation of them.

A separate exploratory follow-up doubled the exclusive mulligan update scale from 8 to 16 while keeping the 80%-greedy mix. Its fresh pilot also failed the pre-set movement gate: mulligan mean total variation was 0.000836 and 0.000064 in its two updates, both below 0.001. It stopped without full training or a final comparison. This follow-up was chosen after the earlier pilot failed and does not establish that a larger scale improves learning.

The broad-versus-greedy comparison also favored the broad system on Judy by 31.17 points (adjusted interval +25.12 to +37.21), and on Relic + Placide by 21.74 points (+15.69 to +27.78). On Oda, its 1.28-point lead was inconclusive (−4.77 to +7.32). Each used 3,600 blocks and 14,400 natural games against the common greedy opponent pool on the expanded bridge. These results and the earlier Yorinobu loss show that performance varies substantially by list; the v1/v2 action-interface difference remains part of the system comparison.

On Johnny, the broad system scored 10.10 points below generic greedy (adjusted interval −16.14 to −4.05) against the common greedy opponents, in 3,600 blocks and 14,400 natural games. This result applies to the broad system; the separately trained Johnny specialist has its own greedy-opponent result below. The controllers use different action encodings.

The Red/Yellow/Blue low-cost specialist scored 12.06 points above the broad model (adjusted interval +3.30 to +20.81) in 3,600 new blocks and 14,400 natural games on the capped bridge. Its separate expanded-bridge transfer is reported below.

Against the common greedy pool, the broad system scored 7.51 points above generic greedy on Cyberpsychosis + Deadman (adjusted interval +1.47 to +13.56) and 26.86 points above on Hanako + Netdriver (+20.82 to +32.91). Each used 3,600 blocks and 14,400 natural games; these remain whole-system comparisons with different action encodings.

The RRY Steel Dragon specialist's fresh comparison with the broad model was inconclusive: +5.58 points, adjusted interval −3.17 to +14.34, over 3,600 blocks and 14,400 natural games. The BBG Towerfall specialist's comparison with round 6 was also inconclusive: +1.01 points, adjusted interval −7.69 to +9.72, using the same sample size. Neither result establishes equal strength.

During the run, concurrent changes to the shared worktree modified the root OpenSpiel Python campaign and its selection test. The source fingerprint guards stopped studies that were still running. A file-by-file comparison found no change to the engine, card data, bridge, or isolated research code at that point. Already completed and independently audited results retain their original source fingerprint. Incomplete samples were not pooled with later games: selected studies restarted from scratch with new seed namespaces, the new full-source fingerprint, and their stated adjusted thresholds. This does not establish that every interrupted study completed.

A later change to the shared root campaign script caused another fingerprint stop. File-by-file verification showed that the evaluator, bridge, engine and all other fingerprinted files were unchanged. One completed direct-match sample was audited against its saved hashes and the exact one-file difference; the unfinished tests restarted with fresh seeds and the new full fingerprint. The direct-match runners do not import the changed campaign script.

## Local model artifacts

The following paths are relative to `submodules/cyberpunk/tools/openspiel/python/runs/strategy-12h-20261112/`. These files are local research artifacts in an ignored directory; they are not part of the tracked source or a deployment. The SHA-256 values are for the complete `.npz` files. The calibrated models require their recorded mulligan temperature of 310.2264314485328; the updated local standard evaluation loader preserves it.

| Tested model | Local checkpoint | File SHA-256 |
| --- | --- | --- |
| Broad round 13 | `round-13/campaign/checkpoints/iter-000030.npz` | `90dc198ea26415a9bd5154e2a22faac17e511dae239184fdc7e24a291466d4b1` |
| Yorinobu specialist | `round-27/target-2/campaign/checkpoints/iter-000040.npz` | `7e62996df14eabaf3e9f8c9b48b54e60cc91cb895b27d5e58dbd690ab70f6deb` |
| Cyberpsychosis specialist | `round-27/target-3/campaign/checkpoints/iter-000050.npz` | `edc9f98b931d58a22b1672019aef99ebe32fdd9adf0c49e44ed687a5bf4cc459` |
| Johnny specialist | `round-17/target-4/campaign/checkpoints/iter-000050.npz` | `dc0909028b5df4f6266d3cea394ec462615dca899d63baa1fd26bbc235a55d09` |
| Relic + Placide specialist | `round-27/target-8/campaign/checkpoints/iter-000050.npz` | `9d7021f26c6c70dd965a83fd786d0d812b9280a3070e756897c2736a35869ebf` |
| Red/Yellow/Green low-cost specialist | `round-27/target-10/campaign/checkpoints/iter-000040.npz` | `6a78fca7e748bbde5b66f29f67aaecb7e192132542fed1a51e9500deb4bf42cd` |
| Red/Yellow/Blue low-cost specialist | `round-27/target-11/campaign/checkpoints/iter-000020.npz` | `939e191847058bdc802564f862e145ab82b6b3e1051731b920614d20bc0d4f06` |

These are the candidates with confirmed gains over the broad model on the expanded Gig-choice bridge in the specified original-champion opponent pool. The broad row is the comparator, not a specialist gain. The full manifests, code snapshots, seeds and audit files are in the same local run directory. The local evaluation path must retain the checkpoint metadata; product deployment and training resume require separate validation.

A transfer study against the `oracle-fast` practice opponent was interrupted by the source-fingerprint change and did not complete. Its partial games are not used here. That opponent can inspect full practice state and may fall back to another policy; even a completed result would need those limits when compared with human play.

A fresh same-interface comparison tested the Johnny specialist against the broad model when each faced the same greedy opponents. The specialist scored 10.69 points higher (cross-round and family-adjusted interval +2.32 to +19.07) over 3,600 blocks and 14,400 natural games. Both target policies used the v2 action interface. This is a comparison against common opponents, not a direct head-to-head win rate. The three specialists in this family were selected after earlier expanded-bridge gains and some greedy outcomes were known; the games and seeds were new.

The Yorinobu specialist scored 12.39 points above the broad model against the same greedy opponents (cross-round and family-adjusted interval +4.02 to +20.76) in a fresh 3,600-block, 14,400-game same-interface comparison. This supports a relative specialist gain against this second opponent style; it does not establish that the specialist beats the greedy controller itself, whose separate comparison was inconclusive.

The Red/Yellow/Blue low-cost specialist also beat the broad model on the expanded bridge: +12.00 points (cross-round and family-adjusted interval +3.07 to +20.93), in 3,600 fresh blocks and 14,400 natural games against the fixed original-champion opponent pool. This was a full restart after the shared-source change; none of the interrupted comparison's partial games was used.

Against common greedy opponents, the Cyberpsychosis specialist scored 8.21 points above the broad model, but the adjusted interval was −0.16 to +16.58 in 3,600 blocks and 14,400 natural games. This same-interface comparison is inconclusive, despite its positive result against the original-champion pool.

In the restarted broad-versus-greedy family, the broad system scored 14.85 points below greedy on Red/Yellow/Green low-cost (adjusted interval −20.89 to −8.80), and 7.00 points below on Red/Yellow/Blue low-cost (−13.05 to −0.95). Each used 3,600 fresh blocks and 14,400 natural games under the new source fingerprint; neither uses the interrupted partial games. As above, these compare complete systems with different action encodings.

The RRY Detonate specialist scored 11.58 points above round 6 (cross-round and family-adjusted interval +2.67 to +20.49) in a fresh 3,600-block, 14,400-game final after the source change. It qualified for a separate comparison with the broad model.

On Relic + Smasher, the broad system scored 6.32 points above generic greedy against the common greedy pool (adjusted interval +0.27 to +12.37) in 3,600 fresh blocks and 14,400 natural games. The lower bound is close to zero. This restarted whole-system comparison uses the new source fingerprint and different action encodings.

Fresh specialist campaigns for all three tournament lists passed the learning audits, but their separate comparisons with round 6 were inconclusive. Yellow/Red Smasher scored +0.54 points (adjusted interval −8.40 to +9.48), Blue/Green Towerfall +3.83 (−5.11 to +12.77), and Red/Green Smasher +1.26 (−7.68 to +10.21). Each used 3,600 fresh blocks and 14,400 natural games. No broad-model follow-up was opened under the pre-set gate.

The Johnny specialist-versus-greedy system comparison was inconclusive: +0.33 points, adjusted interval −4.82 to +5.49, over 3,600 blocks and 14,400 natural games. This fresh restart compares the learned v2 controller with the greedy v1 controller against the same greedy opponents; it does not establish equality.

A fresh broad-model first-Legend replication for Yellow/Red Smasher again favored Adam Smasher over River by 11.25 points (adjusted interval +4.89 to +17.61) and over Viktor by 9.03 points (+2.67 to +15.38), in 3,600 new blocks and 21,600 natural games. The replication was started before the earlier completed result was recovered by post-change audit; it uses the same model and opponent pool, the updated source fingerprint, and new seeds.

The Cyberpsychosis specialist scored 16.11 points above the generic greedy system against the same greedy opponents (adjusted interval +10.95 to +21.27) in a fresh 3,600-block, 14,400-game system comparison. The learned and greedy controllers use v2 and v1 action encodings respectively. This result is compatible with, but does not replace, its inconclusive same-interface comparison with the broad model against that pool.

The broad-model first-Legend family now has a complete valid result for every list. Goro beat both alternatives for Overwatch and Hanako + Netdriver, and Adam Smasher beat both for Yellow/Red Smasher, under the specified model and opponents. No other list established a winner over both alternatives at the family-adjusted threshold. The Detonate confirmation was restarted with fresh seeds after the source change; the other 17 valid original samples recorded unchanged source at completion and passed the saved-record audit. The detailed comparisons and practical scope are in the deck guide.

On BBG Towerfall, the broad system scored 36.32 points above generic greedy against the common greedy opponent pool (adjusted interval +30.27 to +42.37), over 3,600 fresh blocks and 14,400 natural games. This restarted comparison retains the whole-system action-encoding qualification.

On RRY Detonate, the broad system scored 12.99 points above generic greedy against the common greedy opponents (adjusted interval +6.94 to +19.03) in 3,600 fresh blocks and 14,400 natural games. As in the other greedy tests, this compares complete controllers with different action encodings.

The Detonate specialist scored 6.08 points above the broad model against the fixed champion pool, but its adjusted interval was −2.87 to +15.04 in 3,600 blocks and 14,400 games. This is inconclusive. Separately, on RRY Steel Dragon the broad system scored 12.43 points above greedy against the common greedy pool (adjusted interval +6.38 to +18.48) in 3,600 fresh blocks and 14,400 games; this compares different action encodings.

Against the same greedy opponents, the Red/Yellow/Green specialist scored 8.24 points above the broad model, but the cross-round and family-adjusted interval was −0.22 to +16.70 in 3,600 blocks and 14,400 natural games. This same-interface result is inconclusive.

Against the common greedy opponent pool, the Red/Yellow/Blue specialist scored 11.32 points above the broad model (adjusted interval +2.86 to +19.78) in 3,600 fresh blocks and 14,400 natural games. Both learned target models used v2. Separately, the broad system scored 33.44 points above the greedy controller on the Blue/Green Towerfall tournament list (adjusted interval +27.40 to +39.49), also in 3,600 blocks and 14,400 games; this latter comparison includes the v2/v1 interface difference.

In the separate whole-system test, the Red/Yellow/Green specialist scored 6.74 points below generic greedy against the same greedy opponents (adjusted interval −11.89 to −1.58) in 3,600 blocks and 14,400 games. This comparison includes v2 learned versus v1 greedy action encoding. On the Red/Green Smasher tournament list, the broad system scored 26.40 points above greedy (adjusted interval +20.36 to +32.45), also in 3,600 fresh blocks and 14,400 games under the same system-level qualification.

The Relic + Placide specialist scored 12.44 points above the broad model against the common greedy opponent pool (cross-round and family-adjusted interval +3.98 to +20.90) in 3,600 fresh blocks and 14,400 games; both target policies used v2. In a separate whole-system comparison, the Red/Yellow/Blue specialist scored 5.18 points above generic greedy (adjusted interval +0.02 to +10.34), also in 3,600 blocks and 14,400 games. That latter lower bound is very close to zero, and the systems use different action encodings.

The broad system scored 35.43 points above greedy on Yellow/Red Smasher against the same greedy pool (adjusted interval +29.38 to +41.48), in 3,600 fresh blocks and 14,400 natural games. The broad-versus-greedy family is now complete for all 18 lists: nine verified before the source change and nine restarted from scratch after it. Every per-list result uses the original 18-comparison correction, and the controllers' different action encodings remain part of the comparison.

## Broad model versus greedy: all lists

The following table combines **decisions**, not game samples, from the original and restarted parts of the same 18-list family. Each row has its own 3,600 fresh blocks and 14,400 natural games against three common greedy opponents, with a family-adjusted interval. Nine completed under the original source fingerprint; the remaining nine were restarted with new seeds under the new fingerprint. The learned controller uses v2 action encoding and greedy uses v1. The broad system scored higher on 11 lists, lower on four, and inconclusively on three.

| List | Broad minus greedy, points | Adjusted interval |
| --- | ---: | ---: |
| Overwatch | +1.38 | −4.67 to +7.42 |
| Alt + Gears | −5.90 | −11.95 to +0.14 |
| Yorinobu | −15.96 | −22.00 to −9.91 |
| Cyberpsychosis + Deadman | +7.51 | +1.47 to +13.56 |
| Johnny | −10.10 | −16.14 to −4.05 |
| Hanako + Netdriver | +26.86 | +20.82 to +32.91 |
| Oda + Industrial Assembly | +1.28 | −4.77 to +7.32 |
| Judy | +31.17 | +25.12 to +37.21 |
| Relic + Placide | +21.74 | +15.69 to +27.78 |
| Relic + Smasher | +6.32 | +0.27 to +12.37 |
| Red/Yellow/Green low-cost | −14.85 | −20.89 to −8.80 |
| Red/Yellow/Blue low-cost | −7.00 | −13.05 to −0.95 |
| RRY Steel Dragon | +12.43 | +6.38 to +18.48 |
| BBG Towerfall | +36.32 | +30.27 to +42.37 |
| RRY Detonate | +12.99 | +6.94 to +19.03 |
| Yellow/Red Smasher | +35.43 | +29.38 to +41.48 |
| Blue/Green Towerfall | +33.44 | +27.40 to +39.49 |
| Red/Green Smasher | +26.40 | +20.36 to +32.45 |

The Relic + Placide specialist scored 35.79 points above the greedy system against the same greedy opponents (adjusted interval +30.63 to +40.95) in 3,600 blocks and 14,400 natural games. This whole-system comparison includes the learned v2 and greedy v1 action encodings. All three later specialist-versus-greedy tests are now complete.

## Local bridge changes

After the source-bound comparisons completed, the local OpenSpiel bridge was changed to enumerate all legal atomic Gig adjustments instead of stopping at 32. A deterministic public-action replay failed before the change at 32 choices and passed afterward, including applying a previously omitted value. The standard evaluator now reads, validates, hashes, and passes checkpoint mulligan temperature; the typed bridge applies it at the opening choice. Tests cover legacy behavior, invalid metadata, policy identity, and the effect on the opening decision. The focused bridge and temperature suites passed 24 tests, the evaluator and policy-temperature suites passed 20 tests, and the owning package type check passed. The standard and expanded research bridges then produced identical action trajectories for 36 complete local games with the selected broad checkpoint. This is bounded local evidence, not hosted acceptance or proof that training resume preserves the temperature.

A final fresh replication used the updated standard OpenSpiel bridge and evaluator, rather than the isolated research bridge. Across 18 target lists, three fixed original-champion opponent decks and both seats, the broad model scored 5.65 points above round 6 (cross-round adjusted interval +2.34 to +8.96). All 86,400 games in 21,600 matched blocks ended naturally. This independently confirms the average gain through the updated local evaluation path; it is not a direct head-to-head score or a per-list guarantee.

In a separate direct head-to-head test on the updated standard bridge, the broad model won 46,019 and lost 40,381 games against round 6: 53.26% (cross-round adjusted interval 51.60%–54.92%). It used 86,400 natural games in 21,600 matched blocks across the fixed 18-list and three-tournament-deck mixture. Each block swapped model ownership of the two decks and both target seats. The confidence interval is calculated on those blocks; this is a direct result for that mixture, not proof that every list wins.

Against the original champion in a separate direct head-to-head test on the updated bridge, the broad model won 52,536 and lost 33,864 games: 60.81% (cross-round adjusted interval 59.14%–62.47%) over 86,400 natural games in 21,600 matched blocks. The test swapped model ownership of each target/opponent deck pair and both target seats. This measures the stated 18-list and three-tournament-deck mixture, not every matchup or human play.

A fresh direct-match family compared the six expanded-bridge-qualified specialists with the broad model on the updated standard bridge. Each target used 3,600 matched blocks and 14,400 natural games, three tournament opponent decks, both target seats and swapped model/deck ownership. The adjusted intervals cover six specialist comparisons and the cross-round allocation. Three completed first:

| Specialist | Direct score against broad | Adjusted interval |
| --- | ---: | ---: |
| Yorinobu | 57.12% | 52.75%–61.50% |
| Cyberpsychosis + Deadman | 57.30% | 52.91%–61.69% |
| Johnny | 59.02% | 54.65%–63.39% |
| Relic + Placide | 57.88% | 53.48%–62.27% |
| Red/Yellow/Green low-cost | 57.69% | 53.32%–62.07% |
| Red/Yellow/Blue low-cost | 54.94% | 50.57%–59.32% |

These are direct scores for the fixed deck mixture, not a claim that a specialist wins every matchup. The Cyberpsychosis and Relic + Placide matches were restarted with new seeds and a new full-source fingerprint after a shared campaign-script edit; their intervals use the stricter allocation for that later round. No interrupted games were pooled.

The Yorinobu specialist scored 57.12% directly against the broad model (adjusted interval 52.75%–61.50%) in the same fixed-match family, over 3,600 blocks and 14,400 natural games. Its final file completed before a later shared `campaign.py` edit was detected. A separate post-change audit checked the recorded batch hashes and verified that only that unused campaign file differed; the standard evaluator, bridge and game sources remained identical.

In a separate direct whole-system test, the broad model won 60,841 and lost 25,559 games against generic greedy: 70.42% (cross-round adjusted interval 68.75%–72.09%) over 86,400 natural games in 21,600 matched blocks. Each block swapped controller ownership of the target/opponent decks and both target seats. This aggregate covers the fixed 18-list and three-tournament-deck mixture; it does not erase the four per-list common-opponent losses. Learned v2 and greedy v1 action encodings remain part of the system comparison. The interrupted earlier direct test was discarded; this result uses a full fresh sample after the second source change.
