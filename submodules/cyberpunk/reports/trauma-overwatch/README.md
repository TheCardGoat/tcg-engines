# Trauma Overwatch optimization

The objective is an equal-weight win rate above 60% against the fixed RRY
Detonate Gear Curve, BBG Towerfall Control, and RRG Smasher Steel Dragon
gauntlet. Each seed is played with the candidate in both seats. Invalid
games disqualify a confirmation. Search screens and confirmations use
separate seed namespaces.

## Confirmed list and pilot

Use the [optimized deck list](trauma-overwatch-optimized.txt) and the
`trauma-curve-unit-power` pilot. The list keeps the submitted Legends and
three copies of Overwatch. Compared with the previous control, it replaces
two Corpo Security with two Emergency Atlus.

During the first three turns for each player, if Trauma has no Unit,
play the strongest legal Unit that costs at most four Eddies. Prefer the
cheaper Unit when power is equal. During the first four turns, sell an
eligible spare Program when that sale makes a Unit costing at most four
affordable and no Unit is already affordable. Otherwise follow the curve
pilot. Keep an opening hand with a Unit costing at most three and a
Sell-Tag card, subject to the engine's mulligan rules.

| Rival | Wins / games | Win rate | Wins going first / second |
| --- | ---: | ---: | ---: |
| RRY Detonate Gear Curve | 95 / 192 | 49.48% | 48 / 47 |
| BBG Towerfall Control | 159 / 192 | 82.81% | 79 / 80 |
| RRG Smasher Steel Dragon | 138 / 192 | 71.88% | 70 / 68 |
| Overall | 392 / 576 | 68.06% | 197 / 195 |

The confirmation used 96 fresh pairs per rival and had zero invalid
games. Resampling complete pairs within each rival gave a 95% interval of
64.58% to 71.53%. The control scored 60.07% on the same seeds. The paired
gain was 7.99 points (95% interval +4.34 to +11.81). These results apply
to the three fixed local rival lists and pilots.

[Confirmation manifest](unit-power-confirmation-manifest.json) ·
[Per-seed results](unit-power-confirmation-results.json)

## Development history

The original list in the first manifest is the updated 40-card list
provided for this goal. The first full Tactical screen scored 33/72 with
stock Tactical and 18/72 with the Gear placement specialist. A second
pilot screen did not find a gain from deeper Tactical search or generic
ability scoring. Early Units and Corporate Surveillance produced the
best deck in the curve screen.

The first confirmation used the early-Units and Corporate Surveillance
list with the curve pilot. It won 321/576 (55.73%), with zero invalid
games. The earlier 44/72 (61.11%) screen did not hold up on fresh seeds.

| Rival | Wins / games | Win rate | Wins going first / second |
| --- | ---: | ---: | ---: |
| RRY | 77 / 192 | 40.10% | 45 / 32 |
| BBG | 146 / 192 | 76.04% | 75 / 71 |
| RRG | 98 / 192 | 51.04% | 50 / 48 |

## Optimization plan

Use the confirmed early-Units list and curve pilot as the control. Keep the
user's exact list as the original reference. Keep three copies of Overwatch:
Panam's Gift in each candidate. Start with the control's three Legends.

| Rival | Deck changes to test | Pilot decisions to test |
| --- | --- | --- |
| RRY Detonate Gear Curve | Tune the cheap Unit count first. Test one removal or defensive Gear swap at a time. The previous defensive Gear package lost ground here. | Compare selling a spare Program to unlock an early Unit with the current opening. Review lost games for turns where Gear deployment displaced a Unit or an answer to the opposing board. |
| BBG Towerfall Control | Use the control's early pressure and Corporate Surveillance as the reference. Check every proposed swap against this matchup. | Test when to commit a second Unit or Gear and when to keep resources for the next turn. Check whether losses come from slow pressure or from committing into removal. |
| RRG Smasher Steel Dragon | Retest the Field Operator and MaxTac AV package against the control. If it helps, test each swap separately to find which slot matters. | Compare early Gig pressure with keeping a Unit available to contest. Check losses for the first turn where the opponent establishes a lead the pilot cannot recover. |

1. Screen opening decisions on the same deck first. Then compare card
   swaps with the pilot held fixed. The opening-sale rule scored 48/96
   against the control's 49/96, and the best card variants scored 51/96.
   The results did not justify a confirmation.
2. Review paired losses and choose the next change from observed decisions.
   Use only information available to the player. Compare each list change
   with the same pilot and each pilot change with the same list before
   combining gains.
3. Screen on paired seeds with the same rival decks and pilots. Use extra
   RRY pairs when diagnosing that matchup. Rank by the mean of the three
   matchup win rates so extra pairs do not change the weighting. At the
   current BBG and RRG rates, RRY alone would need to rise from 40.10% to
   above 52.92% to reach the overall target.
4. Freeze the selected 40-card list, Legends, and pilot before confirmation.
   Use 96 new seeds per rival, with the candidate in both seats for each
   seed. Include the control on the same seeds to measure the gain. Require
   at least 346 wins in 576 games and zero invalid games for the candidate.
   Report the three matchup rates, first- and second-seat results, and a
   confidence interval computed by resampling seed pairs within each rival.
   If the candidate misses the target, use the losses to guide the next
   screen and reserve new seeds for its confirmation.
5. Publish the passing deck as importable text with its pilot and match
   results.

- [Updated baseline and first screen](screen-manifest.json)
- [Pilot screen](pilot-screen-results.json)
- [Curve screen](curve-screen-results.json)
- [First confirmation](confirmation-results.json)
- [RRY follow-up manifest](rry-screen-manifest.json)
- [RRY follow-up results](rry-screen-results.json)
- [First Unit power and Atlus confirmation](unit-power-confirmation-manifest.json)

The first Unit screen tests deploying an affordable Unit before Gear when
Trauma has no Unit during its first three turns. In confirmation pair 3
against RRY, Trauma played Overwatch on turn 3 before its first Unit on turn
5 in the first seat. In the second seat it played Riot Shield twice before
its first Unit on turn 6. Trauma lost both games. The screen compares the
new pilot on the same list and tests Emergency Atlus, Tyger's Whisper, and
Viktor Vektor as separate deck packages.

The loss review replayed both seats for RRY pairs 3, 5, 12, and 19 and RRG
pairs 1, 6, 14, and 16 from the first confirmation. All 16 losses
reproduced. Gear was Trauma's first card play in three of eight RRY games
and five of eight RRG games. These pairs were chosen because both seats
lost. The counts describe those games and do not measure whether playing
Gear first causes a loss.

The mulligan and blocking screen isolates a stricter opening-hand rule
and a lower threshold for blocking a direct Gig steal. It also tests
both changes together, with and without three additional cheap Units.
The control led at 51.74%. Blocking a single Gig scored 49.65%;
requiring two cheap Units scored 47.92%. Both changes together scored
46.88%, and the version with more cheap Units scored 46.18%. The stricter
mulligan lost five RRY games relative to the control and gained one BBG
game, with the same number of RRG wins. No variant advanced.

The first Unit pilot scored 58.33% against the control's 51.04%.
The gain came from RRY (16/32 versus 9/32). Both pilots won 18/24
against BBG and 16/32 against RRG. The 95% paired interval for the gain
was −0.69 to +15.63 percentage points. The two pilots entered
confirmation on the same list and 96 fresh seeds per rival.

The combat Programs screen keeps the control pilot fixed. It tests
Synapse Burnout for Unit fights and Take Control to reduce Gig steals.
The two mixed packages scored 52.50% each against the control's 49.44%,
with two or three extra RRY wins and one or two fewer RRG wins. Neither
gain cleared its paired uncertainty interval. A follow-up screen compares
both packages against the unchanged list with the first Unit pilot in
all three arms.
In that follow-up the unchanged list led at 66.94%, with 16/40 against
RRY, 23/24 against BBG, and 26/40 against RRG. The mixed packages scored
63.89% and 60.56%, with the same RRY wins and fewer wins against BBG and
RRG. These are screening results. The separate 96-pair-per-rival
confirmation compares the unchanged list with both pilots.

The first Unit pilot won 339/576 (58.85%) in confirmation, with zero
invalid games. The same list with the previous pilot won 306/576 (53.13%).
The paired gain was 5.73 points (95% interval +2.08 to +9.20). The new
pilot won 79/192 against RRY, 149/192 against BBG, and 111/192 against
RRG. It missed the target by seven wins and becomes the next control.
The next screen varies the early Unit window and the opening-sale rule.
One deck arm replaces two Afterparty at Lizzie's with Emergency Atlus
while preserving all Gear.
Removing the automatic opening sale raised the screen score from 56.53%
to 59.44%. RRY stayed at 19/48, BBG gained two wins, and RRG gained one.
The paired gain was 2.92 points (95% interval −1.04 to +7.29). Both window
changes produced identical outcomes to the control, and replacing two
Programs with Atlus scored 56.32%. The leading pilot entered confirmation
against the first Unit control on 96 new pairs per rival.
The no-sale pilot won 318/576 (55.21%) in confirmation versus 330/576
(57.29%) for the control. Both had zero invalid games. The paired
difference was −2.08 points (95% interval −4.34 to +0.17), so the
control retains the automatic sale.

The power screen tests whether choosing the strongest affordable early
Unit helps. The current pilot chooses the cheapest, which can be Corpo
Security, a blocker that cannot attack. The screen also replaces two
copies of Corpo Security with Emergency Atlus while keeping the new
pilot fixed.
The power-first pilot scored 54.72% on the same list versus the control's
49.72%. With the two Atlus swaps it scored 57.78% and improved against
all three contenders. The combined lift was 8.06 points (95% paired
interval +0.56 to +16.11). The combined variant entered confirmation on
a seed namespace separate from both the screen and the no-sale trial.

The combat decisions screen keeps the list fixed. It tests whether search
does better when it can compare plays and steals alongside a winning Unit
fight, and when it can consider direct attacks that the default blocker
heuristic removes. The screen tests each change alone and then both together.
All three changes scored below the control (49.65%). The wider fight
search scored 48.61%, the wider steal search 45.49%, and both together
45.14%. No variant advanced.
