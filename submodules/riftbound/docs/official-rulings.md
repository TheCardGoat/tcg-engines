# Official rulings as executable scenarios

The [inventory](official-rulings.json) records 577 questions, errata, and rules
clarification topics across 23 official source entries, reviewed on October 30, 2026.
The sources include the [Rules and Releases index](https://playriftbound.com/en-us/news/rules-and-releases/)
and the newer [Radiance FAQ](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/),
which is published under Organized Play.

The index audit records all 15 official index entries, including the three beyond
its initial **Show More** boundary. The 15 destinations and their order matched the live index on November 27, 2026. The Rules Hub, Deckbuilding Primer,
introductory article, 16-page introductory PDF and October tournament changelog
now have item-level entries. Two index entries lead to the same Rules Hub.
All 31 October changelog bullets have current tournament rule locators and
explicit coverage statuses; inventory does not mean implementation.

All index-linked pages and the two previously pending tournament documents now
have item-level inventories. The current 53-page policy has 60 rule groups
retaining every one of its 967 numbered definitions. The January archive has
59 superseded groups retaining all 822 historical definitions: 678 match the
current policy after quote normalization; all 144 changed or removed definitions
were reviewed separately. Eight current chapter headings are excluded from the
definition count. Historical wording does not restore outdated requirements such
as an eight-card sideboard. Additional regional release calendars, preconstructed-product exceptions,
general judge remedies and event administration still need implementation.

**This is an incomplete conversion, not a claim that all official rulings have
executable coverage.** A topic can contain multiple examples and boundary cases.
A passing regression demonstrates its named scenario; it does not prove every
possible interaction in the topic.

## Verified coverage status

Of the 577 inventoried topics, 455 have reviewed executable regressions,
36 are partial and none remain unmapped. Another 65 are superseded and 21 editorial.
Thus **36 topics and 0 additional unique documents remain pending**.
The full tournament inventory exposed unresolved rule groups that the shorter
article audits did not capture. The subsequent gameplay reviews close additional
named topics while preserving those tournament and multiplayer gaps.
Topic counts are not percentages of
requirements implemented. The inventory binds **5,438 exact scenario bindings**.

Dated Standard events can pin the eligible sets when registering decks. The English calendar follows Riot’s release announcements for [Origins](https://playriftbound.com/en-us/news/announcements/how-to-buy-riftbound/), [Spiritforged](https://playriftbound.com/en-us/news/announcements/recap-of-our-pax-unplugged-panel/), [Unleashed](https://playriftbound.com/en-us/news/announcements/the-unleashed-overview/), [Vendetta](https://playriftbound.com/en-us/news/announcements/the-vendetta-overview/), and [Radiance](https://playriftbound.com/en-us/news/announcements/the-radiance-overview/). The Korean calendar includes [Origins and Proving Grounds on September 18](https://playriftbound.com/en-us/news/announcements/koreas-rift-opens-on-september-18/) and [Spiritforged on December 11](https://playriftbound.com/ko-kr/news/announcements/spiritforged-kr-launch-reveal/). Organizers can supply a regional release calendar and select the event’s applicable ban list independently.

The integration with current `main` retains all native card definitions and the
Portuguese display-text work. The catalog contains **1,411 executable entries**:
1,406 official printings and five rule tokens. An executable definition alone
does not prove complete rules coverage.

Validation covers **5,383 engine tests in 296 files**, **1,976 card/catalog tests
in 208 files**, 31 deck tests and 35 parser tests. Full package runs and focused
reruns cover the merged changes. All six workspace type checks, changed-file
format/lint checks, and types/cards/engine/decks builds pass. A packaged API smoke
check also verifies public actions and JSON continuation. All **4,463 exact
inventory bindings** match passing results, including **259 bindings** migrated
to native card test files. No hosted flow was tested.

The integration preserves chronological trigger groups, last-known source
information, independent Flow and Show Off instances, replacement choices,
movement payments, and match procedures. It also preserves newer behavior from
`main`: native multi-type cards, optional private choices, unlimited Spiderling
copies, localization exports, and direct-deck-transfer Burnout. Conflicting
expectations were checked against official sources. In particular, changing an
existing Leona penalty does not trigger Ahri again; Heisho requires choosing a
unit to waive Deflect; and Elnuk Herd can choose itself after errata. Full-duel
tests retain their action limit and exact replay comparison with a 60-second
time allowance.

Thirty-four new native discount cases combine Ezreal and friendly/enemy Vex,
including surplus discounts, minimum Energy, universal taxes and independent
Repeat components. The existing cost implementation passes without modification.
Forty-two new native death cases check companionship, Empowered status, Karthus,
reactions, source departure and non-Deathknell Draven. Ten isolated Core probes
expose and fix a broader effect-time information gap: a departing source now
retains its former Might, keywords, printed Energy and location. Those values
remain available through JSON and replay of a new incarnation, without making
the old source affectable or giving ordinary abilities arbitrary look-back access.

The reflexive-damage cases use the exact hypothetical spell from Core 429.5.d,
clearly labeled rather than attributed to printed Consult the Past text. Two
independent abilities retain both their originating spell and the killing ability
ID. Native Annie, Ravenborn Tome, Immortal Phoenix, Blind Fury and counters verify
Bonus Damage, responsible player versus owner, spell-only counter restrictions,
prevention and reactions. Dragon’s Rage remains the unit-sourced negative control.

Unleashed's Unique, Backline and reattachment topics now have reviewed executable
coverage. Unique limits deck construction while allowing a second copy acquired
through Blind Fury during play. Multiple Backline units form a last-assigned
group in either internal order; Tank/ordinary/Backline sequencing and both combat
roles are tested. Native Angle Shot to the current host creates no attachment
or detachment events but still draws. A different host causes exactly one detach
before attachment and transfers Might/location. Attached Equipment's printed
Equip ability remains inactive. These audits needed no production engine change.

Tournament 502.4.b concerns communication of the end-of-match turn procedure.
The engine now exposes its original allowance, active-versus-additional-turn
stage, numbered additional turn and remaining turns to both players. Restart,
completion, sudden death, JSON and detached projections are tested. The old
spell-granted-turn binding was incorrect for this rule. Those tests also used
Time Warp (OGN-122), despite being labeled Chronobreak; their names are corrected.
They now join twelve source-reviewed Time Warp/Promising Future cases under
Core 734–738, including two new cases with mixed turns nested twice for both
starting actors. The sixteen cases cover insertion order, original ordinary
continuation, turn procedures, ownership, countering and JSON. Radiance
Chronobreak itself now has the independent native coverage described below.

Tournament decision changes use a bounded private checkpoint and a trusted
assessment of OPL, immediacy and external information/reactions. Rune conversions
and optional prior rune payments can be reversed. A pure priority pass retains
focus; passing focus, another game action or execution closes the old window.
Draws, reveals and random outcomes require a general judge remedy rather than
silent hidden-card rollback. Clock announcements survive and player projections
exclude checkpoints. The general policy/remedy topic remains partial.

Kennen and Endless Riches now put their play abilities on the trigger chain.
Countering that ability leaves the permanent in play without executing it; the
ability can also resolve after the permanent leaves. The earlier direct execution
removed this response window and is corrected in authored definitions.

Burn is now a distinct action with completed card events, actor/source
attribution, and a public per-turn count. Blade Twirler, Shadow Temple, Forgotten
Relic and Shadow Order Disciple are implemented. Kharox now performs real Burn
instead of generic top-to-trash transfers. Burn as a fixed non-resource cost
occurs during finalization; declining an optional ability performs no Burn, and
countering the paid ability does not undo it. Private deck identities cannot be
chosen for that cost. Burnout, prevention, turn resets, timing and JSON are tested.

Forgotten Relic creates an independent reflexive ability only after burning a
unit. Its bonus retains that unit's Might after recycling and source departure.
A Repeat regression exposed inherited keys colliding with the parent's scoped
keys; explicit child aliases now isolate each frozen snapshot. Hypothetical Core
observer/reference cases use isolated definitions and real public actions.
The catalog contains **974 implemented definitions** and **434 unsupported
printings**, including Endless Riches, Kennen’s two printings and Stargazer.

The Flow topic now has 88 audited scenarios, including 64 new cases covering
multiple printed/granted instances, non-resource costs, temporary grants and
Stargazer. Kennen Burns two on play and grants a chosen spell Flow equal to its
printed cost when conquering. Grants expire in trash at turn end and are lost on
zone departure. Selecting one Flow cost leaves the others unpaid; ordinary
additional and Repeat costs still apply. Tests also distinguish an actual Flow
play from an effect-instructed play, check both players, ownership, timing,
counters, failed finalization, suggestions and JSON continuation. Hypothetical
fixtures isolate Core boundaries that printed cards do not currently exercise.
This closes the inventoried mechanic topic's named scenarios; other unimplemented
Flow cards and general replacement topics remain separate work. Six additional
Flow bindings distinguish Endless Riches’ ordinary trash permission from Flow:
they differ when a counter returns the spell to hand, and Stargazer can discount
the ordinary-cost play without installing Flow’s delayed banishment.

The Skip topic now has 91 reviewed scenarios and remains **partial**. The engine
supports Endless Riches’ continuous Draw Phase skip, a unit’s next move this
turn and a player’s next conquer point this turn. A skipped event produces no
corresponding trigger. Standard movement still pays exhaustion; skipped movement
has no destination tax or combat. Skipping a point preserves the conquest itself
and does not consume a skip on a final-conquest draw or forbidden point gain.
Delayed skips also cover the Scoring Step, Main Phase and Ending Step, including additional turns. Whole Ending Phase skips, whole turns, other steps and arbitrary-event skips remain pending.

Endless Riches also banishes hand/trash before Burn 7, allows ordinary-cost plays
from trash and replaces non-deck entries to its controller’s trash with banishment.
Replaced discard/death costs remain paid without false discard/death events.
Tests cover Hourglass choice, simultaneous source departure, ownership, hidden
reveal, Burn Out, JSON and exclusions for tokens/runes. “Card” here means a
main-deck card. Hypothetical Core fixtures exercise the generic boundaries.

An earlier full run passed **4,076 tests across 212 files** and verified all
3,267 bindings then recorded.

Trusted event adjudication can apply game-loss penalties, restart a prepared
game, and announce Swiss or elimination round time. A skipped initial game does
not fabricate opening hands or revealed battlefields; it locks sideboarding for
the following game. A game loss after fields are revealed consumes both fields.
A restart keeps the prepared decks, Chosen Champion, fields and starter, resets
the duel, and preserves any countdown or sudden-death rule.

Timed play finishes the active turn and three more actual turns. Swiss requires
a two-point lead to win an incomplete game; elimination requires any lead. Game
wins then determine the match. Tied elimination points and game wins continue
until an actual point is gained. A fresh required tiebreak game gets its first
turn plus five further turns. Final-point restrictions and Tianna's point-gain
prevention remain effective in sudden death. The turn boundary stops before an
extra Beginning Phase can add a hold point. Real Time Warps, pending Ending-Step
work, natural wins, opening mulligans and JSON continuation are covered.

A regression caught a round-time announcement disappearing when a suspended
replacement replayed its checkpoint. The announcement now survives that replay;
checkpoint turn offsets prevent already-started turns from being counted twice.
This is a trusted judge/clock API, not an ordinary player command. Hosted service
authorization and UI flows remain outside this local-engine proof.

The preceding full run passed **4,025 tests across 211 files**, with all 3,211
bindings then recorded verified.

The former match orchestration gap now has a public match API and reviewed
scenarios, but remains **partial** pending late best-of-five draw histories.
Normal best-of-three/five sequences, actual point-scoring victories, battlefield
removal and ordinary fourth/fifth-game reuse are executable. Core and tournament
draw procedures are distinct: tournament draws require the same fields and
starter next game and prohibit sideboarding. Sideboard exchanges preserve the
registered physical pool and fixed deck components, and can change the eligible
Chosen Champion. New games reset the duel state; preparation, decklists and
hands retain their appropriate privacy. JSON continuation is deterministic.

The API defaults tournament matches to Standard registration, including when
its optional format was omitted. Penalty losses, skipped initial games, restarts and timed endings now have
reviewed scenarios. Hosted/UI integration remains unverified.
The introductory guide’s four-player card turns and combat remain open.

The preceding full engine run passed **3,989 tests across 210 files**, including
65 registration scenarios, and verified all 3,170 bindings then recorded.

Explicit `format: "standard"` setup enforces the November 23 general ban list by default
and exactly forty cards including the Chosen Champion. Core Rules casual setup
continues to permit oversized decks and banned-card behavior. The Rules Hub's
extra Wuju Bladesman ban is verified for 2v2 registration. The team match engine also resolves scoring and concessions. Event addenda and the low-OPL exact-preconstructed-deck exception
remain pending and are not claimed as implemented.

Current Tournament Rule 601.1.c.1 permits sideboards with up to ten cards,
replacing the deck package's zero-or-eight restriction. Both registration paths
count full card names across Main Deck and sideboard, including alternate art
and the Chosen Champion. Engine Unique/signature limits cover the sideboard too.
The deck package rejects repeated battlefield names, even across canonical IDs.
Both validators can use the same versioned ban-list snapshot; unregistered bench
cards are not checked as part of the deck.

New public setup cases reproduce the Primer's Legend identity, both eligible
Lee Sin champions, other champion units in the Main Deck, signature restrictions,
rune counts and allowed ratios, and three distinct colorless battlefields.
Recommended unit/spell/signature quantities are advice: a legal all-spell Main
Deck is accepted. The separate introductory PDF's twelve topics are inventoried
with explicit current-rules reconciliation work rather than promoted on the
strength of broad filename matches.

The preceding full run passed **3,924 tests across 209 files** and matched all
3,099 exact bindings then recorded. The executable catalog remains **962
definitions** with **446 unsupported official printings**.

Forty-nine new scenarios implement the repeated Expiration Step and Ekko's
linked next-unit discount, and verify expired delayed abilities. Both players
reproduce the exact Ekko/Unlicensed Armory ruling: a saved unit is not killed
again on a later turn. Direct and pending token plays consume the next-unit
benefit once. Return/replay, controller changes, failed payment, unused discounts,
and JSON continuation preserve the appropriate duration and owner.

Expiration now repeats after items undergo FEPR during it. Might bonuses, damage,
and stun applied in reaction to an expiration-created Fiora trigger are removed
before the next turn. Repeated triggers, declining, healing before a sustaining
bonus expires, and keeping Sona's earlier Ending Step separate are verified.
The current Core Rules' late Targon's Peak and Hostile Takeover examples pass
for both players; their missed end-of-this-turn triggers do not reappear later.
Thrill of the Hunt is implemented with owner-driven pending replay to any
battlefield, while base and play prohibitions remain enforced. Previously
reviewed Akshan source-departure cases cover the third named Core example.

The catalog now contains **962 implemented definitions** and **446 unsupported
official printings**. This closes three reviewed topics: Unleashed's expiration
loop, Vendetta's expired delayed abilities, and Radiance's Ekko duration ruling.
Cleanup ordering and general dependency chains/cycles remain pending.

The preceding full engine run passed **3,875 tests across 206 files** and verified
all 3,046 bindings then recorded.

Thirty-seven new public-action scenarios implement Ahri, Confident for both
printings and review the remaining Radiance reduction-event FAQ. Both players
reproduce Leona applying a new minus-two component to a stunned one-Might unit
after Discipline while its final Might stays at one. The contrasting stunned
three-Might case retains its existing minus-eight component and does not trigger
Ahri again. Reduction events now observe applied negative effects separately
from final Might changes, with the responsible controller and source recorded.

Other cases cover spells, Disarm, activated-ability attribution, copied and
multiple observers, conditional floors, Repeat at zero public Might, swap
arithmetic, replaced/countered/ignored instructions, locality, friendly targets,
response windows, departure, and JSON continuation. A new timestamp regression
exposed passive effects using card creation order; overlapping Leona components
now follow their entry/application times. That batch brought the catalog to **959 implemented
definitions** and **449 unsupported official printings**. General cross-object
dependency chains and cycles remain pending; these named cases do not prove them.

The preceding full engine run passed **3,833 tests across 205 files**. After that
run, Lunar Boon and the exact named FAQ examples were added; the subsequent
focused run passed **195 tests across 7 files**, including **63 Show Off and
Lunar Boon scenarios**. Engine/card/parser type checks and the 16-test executable
card catalog suite passed for that batch.

Five more topics now have reviewed scenarios: Show Off, its facedown restriction
and snapshotted characteristics, Pick, and Predict. All six printed Show Off
cards are implemented, along with Lunar Boon for the exact FAQ discard example.
Both players reproduce Roar after Star-Crossed returns the shown unit and after
Lunar Boon discards it; Frigid Touch also leaves the saved damage unchanged.

Show Off occurs before costs, optionally per instance. It reveals only chosen
hand cards, picks friendly face-up objects without targeting, and saves their
referenced characteristics. Tests cover Construct's ready entry, Preparations'
conditional rune targets, Empyrean's private Predict and draw, Roar's damage,
Guardian's Power, and Display's two/four Recruit branch. Hand/board eligibility,
tokens, control versus ownership, illegal or incomplete sets, payment rollback,
Hidden locality, pending plays, Repeat, countering, stolen choices, and JSON
continuation are executable. Hypothetical Core Rules text is isolated to test
fixtures for mixed five-unit sets with different names, multiple independent
instances, and a shown card discarded as the same spell's additional cost.

Empyrean freezes the shown card's Power cost, optionally recycles any subset of
the inspected cards, and orders the rest before drawing. A zero-Power choice
still draws two without inspection, and its finalized play effect retains the
snapshot after both objects leave. The verified catalog then contained **957
implemented definitions** and **451 unsupported official printings**.

The preceding focused run passed **305 tests across 10 files**, including 16 new
public-action scenarios for dependent keywords. Engine and card type checks
passed after rebuilding the types package.

Three more Unleashed patch topics now have reviewed scenarios: XP/Hunt/Level,
dependent keywords and Legion, and Ambush's conditional permissions. The Core
Rules' hypothetical Level 11 plus Legion conquer-point ability exposed a missing
capability: an ability could express only one dependency. `Condition.all` now
requires every listed condition, preserving the source and evaluation context.
Both players are tested with all four combinations of XP and Legion eligibility.

Other new scenarios distinguish inactive text from finalized chain items. An
inactive Sun Disc ability cannot be activated; playing Sun Disc can enable its
own separate activated ability. Dangerous Duo cannot count itself toward its
play trigger, nor trigger retrospectively after a later spell. Wuju Apprentice's
finalized draw and the conjunctive conquer ability survive a Poppy reaction that
spends XP below their Level thresholds. These continuations also survive JSON.
Reviewed existing tests add Hunt sums, public persistent XP, spending and lethal
cleanup, Level entry/discount/aura/protection boundaries, borrowed Empowered
text, countered cards, and Ambush's location, cost, restriction, and timing cases.

The preceding full engine run passed **3,752 tests across 203 files**. A subsequent
focused run passed **54 tests across 2 files**, including seven scenarios added
after that full run. Engine/card/parser type checks and the 16-test executable
card catalog suite passed for that batch.

Forty Brush scenarios and fourteen Ivern, Nurturer scenarios implement six more
official printing IDs. All 21 Unleashed FAQ topics now have reviewed named
scenarios. The two remaining FAQ questions cover recursive Brush replacement and
Aspirant's Climb changing the Victory Score. The Victory Score patch topic is
also reviewed; generic Replace and Create remain partial for other object types.

Battlefield replacement preserves the location's logical references, units,
Hidden cards, control, contested state, and scoring history. New tokens belong
to their creator; swapping back restores the original card's identity and owner
while retaining current control. Recursive replacement makes old tokens cease
without losing the original card. Tests cover both simultaneous trigger orders,
pending Navori Fighting Pit references, a contested battlefield with Rengar,
Baron Pit tokens that cannot be restored, and Might loss causing lethal cleanup.
Brush's continuous bonus applies once to each matching unit on either side.

Victory tests include the exact tied-eight-point FAQ for both players, a leader
winning at cleanup, final-point draws above the threshold, independently replacing
and restoring one of two Climbs, and single versus repeated empty-trash burnout.
Nurturer inspects three cards privately, optionally reveals and draws a unit,
recycles the rest, and queues a separate buff ability only for a revealed Bird,
Cat, Dog, or Poro. Both printings and both players are covered, including a missing
source, invalid targets, declined choices, and serialized continuation. The
verified catalog then contained 950 implemented definitions and 458 unsupported
official printings.

The preceding full run passed **3,698 tests across 200 files**. Subsequent focused
runs passed **258 tests across 12 files**, including Investigator's final
targeting repair and seven additional scenarios written after that full run.

Thirty-two new public-action scenarios close eight Unleashed FAQ and patch
topics. Ordered costs complete without intervening cleanup, even when spending
a buff makes the next payment object lethal, or a replacement pauses payment.
Invalid later costs roll back the entire action. New cases exposed two missing
cleanup points: activated and triggered abilities now complete cleanup after
finalization and before the response window. Both Sett printings therefore die
after spending a sustaining buff before their later +4 Might can resolve.
Wildclaw Shaman's payment unit likewise dies before the buff/ready effect resolves.
Two Garen/Mixologist cases finish every lethal cleanup before the Deathknell
targets the newly dead Clockwork Keeper, then resume its free play from JSON.

Piltover Enforcer is implemented for all three printings, with 14 scenarios
covering the three-excess threshold, both players, defensive conquest of a neutral
battlefield, optional decisions, immediate exhaust payment, later readying,
invalid targets, a departing target, repeated conquests, and serialization.
Investigator now finalizes its explicit opponent target before revealing that
hand; its optional XP payment and public card selection occur during resolution,
which cannot be interrupted. Three Orianna/Soraka/Jayce/Patron cases distinguish
a replaced kill paying a cost from an unsuccessful kill failing an "if you do"
instruction. The historical Draven example follows the later Vendetta erratum's
pay-to wording and finalization timing. The catalog then contained 944 implemented
definitions and 464 unsupported official printings.

Reviewed existing scenarios complete the trigger-clause families (Sona, Rake,
Ekko, Loose Cannon, Ornn, Investigator, Jayce, and current Draven), showdown
staging/promotion, and HOT FEPR's combat and cleanup boundaries. Combat death
chains finish before the result, win chains before conquest, and conquer chains
before combat ends. Special healing runs before further lethal checks and later
Deathknell damage. Pending items wait until cleanup finishes. These are reviewed
named scenarios; general unreviewed layers, expiration loops, multiplayer, and
the separate document inventory remain pending.

The preceding focused runs passed **260 tests across 16 unique files**, including
14 new pending-control scenarios and the affected control, combat, movement,
death, inspection, spell-play, and cost boundaries. Engine type checks passed.
All **2,411 exact scenario bindings** were checked against the newest available
report for each file, combining these runs with the preceding audit.

The four official pending-play examples now have explicit tests for both players:
Cruel Patron sacrificing the last Recruit, Baited Hook killing and replacing the
last four-Might unit, Arcane Shift banishing and replaying the last Thousand-Tailed
Watcher, and Glasc Mixologist reviving to its battlefield. These exposed and fixed
a cleanup bug: an empty battlefield lost control while Mixologist's Deathknell
waited for targets. Queued triggers are pending chain items (Core 383.2.c.3 and
383.3), so control persists through their finalization. Declining or lacking a
legal target releases the empty battlefield. Combat revival and JSON continuation
are covered too. Eight reviewed existing scenarios add Hostile Takeover,
Stormbringer, active versus merely staged conflicts, and staged conflict changes.
Stormbringer's case now explicitly requires a noncombat showdown after killing
the last defender, with conquest occurring only after that showdown finishes.
These close the Unleashed pending-control FAQ and battlefield-control patch topic.

A preceding full engine run, **before that cleanup repair**, passed **3,657 tests
across 197 files**. A subsequent
focused run passed **73 tests across 3 files**, including two new modal-choice
cases added after that full run. Engine/card/types/parser type checks and the
16-test executable card catalog suite passed. All **2,375 exact scenario
bindings** were checked against the newest available report for each file.

Thirty-one new public-action scenarios implement both Orianna, Lady of Clockwork
printings, closing four Radiance topics. Gear gains unit and gear types with base
Might equal to its Energy cost, preserving its incarnation, readiness, location,
and token status. Attached Equipment immediately detaches when becoming a unit;
Equip and Weaponmaster may choose it and pay their costs, but cannot attach it.
Choosing another gear ends the previous animation during successful finalization,
before the new effect resolves. Retained attachments still grant Effect Text,
copied abilities, tags, keywords, and Bonus Damage to a host that stops being a
unit, while Might Bonuses do not apply. Tests cover ordinary gear recall, Deploy
gear remaining in base, Command: Attack, combat/showdown staging, both players,
copy layers, native unit-gears, same-object and declined choices, response removal,
source departure, replay, and JSON continuation. The catalog then contained
941 implemented definitions and 467 unsupported official printings.

Three further Radiance clarifications now have reviewed regressions: actions
performed during original finalization remain valid after a spell changes
controller; remaking choices requires a complete legal set and fires targeting
observers again; mandatory requirements must coexist with restrictions. Two new
Command: Attack/Mystic Reversal scenarios require the new mode, targets, and
destinations together, preserve payment and finalization history, and continue
identically from saved state. Reviewed existing cases cover optional payments,
Hidden restrictions, Roost's compatible and competing requirements, and the FAQ's
Grimwyrm, Breach, and stolen-unit examples.

The initial broader run exposed a performance regression in suggestion-heavy
tests. Allowing attachments on gear hosts caused repeated scans of every board
object. A derived per-state attachment index, invalidated by attach/detach, and a
single Bonus Damage scan remove that repeated work. All 123 focused animation,
Equipment, copy, target-cap, and location tests passed before the clean full run.
The index is rebuilt for serialized states and does not change authoritative data.

The preceding focused runs passed **208 engine tests across 10 files**, including
35 new Neeko/Kharox scenarios and related setup, errata, control, death replacement,
legend, replay, and targeting checks. Engine/card type checks and the 16-test
executable card catalog suite passed. All **2,263 exact scenario bindings** were
checked against the newest available report for each file, combining these runs
with the preceding engine audit.

Neeko, Blending In and Kharox are implemented, closing four Radiance topics. The
explicit Neeko erratum permits zero to three different legend names, shared by all
copies and excluding the starting legend. Neeko in the Main Deck or sideboard
permits those deckbuilding choices; opposing registration does not. Unselected
legends remain private data and create no game objects. Selected legends appear
ready as non-token cards with ordinary abilities, and duplicate live choices are
unavailable. Their existence is linked to the creating Neeko's board incarnation.
Only its linked legend ceases to exist when that incarnation leaves; movement,
control changes, and a surviving death replacement preserve it. Replay, Hidden
Temporal Breach, both players, target validation, Hall of Legends' non-targeted
choice, private projections, and JSON creation/expiration are covered.

The exact Kharox example uses the play-effect controller's registered legends,
even though Neeko is owned by the opponent. With no registered Neeko, the legend
instruction is ignored. Tests also cover a sideboard-only Neeko, a Neeko just
burned by the parent ability, declining the reflexive play, and retaining a
borrowed Cruel Patron's mandatory sacrifice while waiving base costs. The catalog
now contains 939 implemented and 469 unsupported definitions. All four Radiance
errata now have reviewed regressions. Sideboard entries here are registration
metadata; tournament and between-game policies remain in the pending document
and match audits.

The preceding engine audit ran **3,591 tests across 195 files**: 3,589 passed and
two old recycling expectations contradicted the official owner-directed recycling
clarification. Those two tests were corrected to require one Karma trigger for
each card owner, including the opponent; their focused rerun passed all **23 tests
across 2 files**. Thus the latest result for every engine file is passing. This
was a full local engine audit plus a focused correction rerun, not a single clean
full-suite run. Engine/card/parser type checks and the 16-test executable card
catalog suite passed. All **2,195 exact scenario bindings** were checked against
the newest report for each file from this audit and rerun.

Thirty-two new public-action scenarios implement Patched Porobot, Hwei, Brooding
Painter, and both Swain, Visionary printings, closing three Vendetta topics.
Porobot is one object with both unit and gear types. It enters exhausted, moves
and stays at a battlefield as a unit, and can be targeted or removed as either
type. Its play trigger counts other friendly gear, including other Porobots;
copy effects carry the complete type set. Here to Help can play it to the required
battlefield without applying an ordinary gear's conflicting base restriction.

Hwei's exact Porobot discard generates both reflexives in the controller's chosen
order. Saved types determine the branches, and each child has separate choices
and resolution. Tests cover single-type discards, the freshly drawn card, zero to
two friendly runes, invalid enemy choices, source departure, and JSON continuation.
Swain's exact Porobot/Stupefy sequence yields two total points with two finalized
cards. Both players and printings, separate cards, missing types, tokens, a
countered spell, departure, turn reset, Vision, and serialized history are covered.
The catalog now contains 937 implemented and 471 unsupported definitions.

The preceding focused runs passed **185 tests across 10 files**, covering delayed
spell kills, Phoenix payments and replays, death replacements, linked instructions,
movement, and Repeat. Engine/card type checks and the 15-test executable card
catalog suite passed. All **2,141 exact scenario bindings** were checked against
the newest available report for each file, combining these focused runs with
earlier reports.

Imperial Decree now has 11 new public-action scenarios closing the delayed
attribution FAQ. The exact Hextech Ray/Elder Dragon interaction credits the
spell-generated delayed kill to Decree's controller, and Phoenix can pay to play
from the Trash without paying its base costs. The cases cover both Elder
printings, opposing damage, friendly victims, wrong-owner Phoenix, nonlethal
damage without Decree, evaded and replaced kills, declined payment, expiry, and
serialization before damage and after the delayed kill is queued. Five reviewed
existing cases add combat, unit damage, later arrivals, multiple victims, and
Guillotine's shared attribution path.

Seven new linked-instruction/Academy cases verify the FAQ's Flash and Star-Crossed
responses and its exact Academy-granted Repeat example: Hidden Blade draws only
two when both executions choose the same unit, and four when distinct units stay
legal. The Academy's Hold trigger is now implemented. Tests also cover both
controllers, declining Repeat, unit plays retaining the grant, expiry, and saved
finalization. Eleven linked-instruction scenarios are now mapped, including
existing Ride the Wind/Vilemaw, normal kill, death replacement, and Smite cases.
This topic remains partial because the hypothetical unit with a passive that
forbids being killed still lacks a prohibition scenario. Replacement survival
does not prove that boundary. The catalog now contains 933 implemented and 475
unsupported definitions.

The preceding focused runs passed **203 tests across 9 files**, covering optional
battlefield costs, mandatory location requirements, restrictions, forced replays,
Hidden, optional-cost discounts, base/full-cost waivers, and entry replacements.
Engine/card type checks and the 15-test executable card catalog suite passed.
All **2,116 exact scenario bindings** were checked against the newest available
report for each file, combining these focused runs with earlier reports.

Temporal Breach and Dragon Roost now have 30 new public-action scenarios that
close three Vendetta FAQ topics. Players can choose Roost's optional two-Power
cost while finalizing a Dragon; the chosen battlefields become mandatory positive
location requirements. Compatible requirements must all be met, while competing
maximal sets give the player a choice. Grimwyrm, Rockfall, Warden, and base
ownership remain restrictions. The exact Elder Dragon/Breach example permits
base or Roost, and the exact stolen-unit example remains banished after an
unfinalizable foreign-base replay. Reviewed existing Grimwyrm and Baron cases
also verify conquest history and the distinction between play instructions and
entry replacements. Tests cover both players, multiple Roosts, discounts,
timing, declined or invalid fees, Here to Help from hand/Hidden, sacrifices,
Accelerate, tokens, countering, Hidden mistargeting, suggestions, and saved-state
continuation. The catalog contains 932 implemented and 476 unsupported definitions.

The preceding focused runs passed **148 tests across 8 files**, covering Akali,
remembered movement, conditional sources, effect-driven replays, Empower,
Iascylla, linked targeting, and untargetability. Engine/card type checks and
the 15-test executable card catalog suite passed. All **2,078 exact scenario
bindings** were checked against the newest available report for each file,
combining these focused runs with earlier reports.

Akali, Deadly Weapon now has 21 public-action scenarios covering both printings.
Her movement trigger freezes its target restriction to the battlefield endpoints
of that specific move. The exact Hidden Blade response kills Akali and draws
two, but the previously finalized ability still deals one at the remembered
battlefield. Empowered is checked when damage resolves. A failing test exposed
conditional execution reading a replayed source's new status; the engine now
checks the original incarnation, including during JSON continuation. Other cases
cover both endpoints, further moves, targets moving between endpoints or to base,
grouped movement, Deflect, countering, optional choices, and payment. The catalog
contains 930 implemented and 478 unsupported definitions.

The preceding focused runs passed **231 tests across 12 files**, covering Dragon
Form, Akali/Star-Crossed, Might transitions, copy and arithmetic layers, Repeat,
target legality, and simultaneous return triggers. Engine/card type checks and
the 15-test executable card catalog suite passed. All **2,057 exact scenario
bindings** were checked against the newest available report for each file,
combining these focused runs with earlier reports.

Dragon Form now has 21 public-action scenarios. A temporary base-Might value is
applied after copy effects and before arithmetic, and expires with other turn
effects. The exact Stupefy/Grand Duelist example never crosses five, while an
actual crossing triggers normally. Tests distinguish native copyable Might from
the applied trait change, preserve buffs and Equipment, and cover independent
Repeat events, Flow, payment, responses, departure, and JSON continuation. Four
cases also strengthen the broader Origins layer topic, which remains partial
pending general dependency-chain and cycle behavior.

Both Akali, Silent printings and Star-Crossed now have 20 public-action scenarios.
The exact Flash response makes Akali untargetable before Star-Crossed resolves;
the independent friendly target still returns. Tests cover the movement-trigger
window before combat, empty showdowns, control versus ownership, copies, area
damage, costs, target validation, expiration, owner-hand returns, and saved
continuation. A failing Repeat scenario exposed missing offsets in the new
combined-target recipient; finalization now shifts each pair independently.
The executable catalog contains 928 implemented and 480 unsupported cards.

In that preceding review, the Akali, Deadly Weapon referent topic was reclassified from candidate audit to
unmapped: its candidate suite tests other cards and does not implement the exact
Hidden Blade example. The implementation and tests above now close that gap.

The preceding focused runs passed **176 tests across 8 files**, covering numeric
Might transitions, Profiteer's payments, Empower, copies, replacement effects,
conditional Might, and returned-unit costs. Engine/card type checks and the
15-test executable card catalog suite passed. All **2,012 exact scenario bindings**
were checked against the newest available report for each file, combining these
focused runs with earlier reports.

Renekton, Brute now has 15 public-action scenarios across all three printings.
The engine observes numeric Might transitions without serializing a derived
cache. His triggered ability requires a crossing from below ten to ten or more;
changes entirely above the threshold do not qualify. Tests execute the FAQ's
eleven-Might Profiteer example, crossing back, overshooting, a response that lowers
Might before the trigger resolves, source departure, persistent Empowered status,
simultaneous Mighty/ten-Might triggers in either order, and JSON continuation.
Profiteer's 14 scenarios cover the exact Ambessa/Kayle legend-control example,
permitted target kinds, paid finalization and response timing, Deflect, invalid
payments and targets, decline, countering, departure, and saved continuation.
The executable catalog contains 924 implemented and 484 unsupported cards.

The preceding focused runs passed **183 tests across 9 files**, covering scoped
ignore effects, combat assignment, domain targeting, Repeat, copied traits,
Equipment, and Heisho. Engine/card type checks and the 15-test executable card
catalog suite passed. All **1,983 exact scenario bindings** were checked against
the newest available report for each file; this combines fresh focused reports
with earlier reports rather than claiming a fresh full-suite run.

The ignoring-effects patch now has reviewed regressions covering all three
current catalog cards with explicit ability-ignore text. Decree of Insight's
19 scenarios verify that only its own Deflect payment is waived, while printed
and Repeat costs, enemy Body targeting, untargetability, and responses remain
effective. Domain targeting uses current copied traits and is rechecked on
resolution. Dune Surfer's 12 scenarios verify player- and location-specific Tank
assignment, retained Backline, granted Tank, stun, departure, copying, simultaneous
assignment, suggestions, and JSON continuation. Neither implementation removes
the ignored keyword. The executable catalog contains 920 implemented and 488
unsupported cards.

The preceding focused runs passed **143 tests across 6 files**, covering Heisho,
targeting events, Repeat, discounts, linked locations, and play restrictions.
Engine/card type checks and the 15-test executable card catalog suite passed.
All **1,952 exact scenario bindings** were checked against the latest available
report for each file, combining fresh focused reports with previous reports.

Heisho's FAQ now has 18 public-action scenarios. The exact Icathian Rain example
first reproduced an incorrect Power charge. The shared Deflect payment calculation
now ignores every instance for that item when it chooses something at Heisho,
without removing the keyword or affecting other items. Tests cover either player,
deployed gear at an uncontrolled battlefield, activated and triggered abilities,
Repeat, Hidden, target departure, retained base costs and untargetability,
suggestions, and JSON continuation. The general ignoring-effects patch was
partial at that stage; the review above completes the current card exceptions.
The executable catalog at that stage contained
918 implemented and 490 unsupported cards.

All eight Vendetta errata now have reviewed executable regressions. The preceding
focused runs passed **195 tests across 8 files**, including the scenarios bound
to every erratum in that article. The engine type check passed. All **1,930 exact
scenario bindings** were checked against the latest available report for each
file, combining these fresh reports with previous reports.

The final four errata audits reviewed 38 scenarios and added five of them:
Draven pays Fury before resolution and does not receive a refund after leaving;
Fizz recycles after Abandon or Rebuttal while respecting self-instructed chain
departure; and Stalking Wolf can replace the last friendly animal on an opponent's
closed chain without gaining permission to enter base. Existing Emperor's Dais
cases prove its Energy and returned-unit payments occur before responses. This
batch strengthened Draven's expiry assertions and added saved continuation tests;
the existing engine passed without runtime changes.

The preceding focused runs passed **156 tests across 8 files**, covering Resonating
Strike, Repeat, linked targeting, Hidden, and applied movement costs. Engine and
card type checks and the 15-test executable card catalog suite passed. All
**1,891 exact scenario bindings** were checked against the latest available report
for each file, combining fresh focused reports with earlier reports.

Resonating Strike's Vendetta erratum now has 22 public-action scenarios. Its
Reaction timing works on an opponent's closed chain. Linked target validation
requires a controlled battlefield and a friendly unit at another location,
including during rechoice and each Repeat execution. Hidden applies its locality
exception separately according to the chosen battlefield. The Might bonus follows
a prevented move but not a mistargeted unit; the spell's own move preserves the
unit reference for the bonus. Tests cover responses, closed-chain battlefield
control, countering, theft, costs, suggestions, expiration, and saved continuation.
The executable catalog now contains 917 implemented and 491 unsupported cards.

The preceding focused runs passed **115 tests across 7 files**, covering Diana,
showdown/control transitions, combat triggers, Ambush, and deck inspections.
Engine and card type checks and the 15-test executable card catalog suite passed.
All **1,869 exact scenario bindings** were checked against the latest available
report for each file, combining these fresh reports with earlier reports.

Diana's Vendetta erratum now has 21 public-action scenarios. Her controller pays
one Energy during trigger finalization; Predict, reveal, and conditional draw
happen on resolution. A new showdown event precedes attacker/defender designation
and observes both players' Dianas at that battlefield. Tests distinguish a new
showdown from surprise defense upgrading the existing showdown, and cover source
departure, late entry, private Predict choices, Nocturne, responses, and JSON
continuation. Both Diana printings are implemented; the executable catalog now
contains 916 implemented and 492 unsupported cards.

The latest completeness audit ran **1,973 tests across 107 files**: 1,971 passed
and two timed out during an approximately 16-minute stall. A focused rerun of
both affected files (`quick-draw-hidden` and `sand-soldiers`) passed all 27 tests
in 2.79 seconds with the default timeout. The strict command failed on the initial
timeouts before validating exact bindings; this was not a clean strict run.
The remaining pending topics and six pending documents independently prevent completion.

The preceding focused runs passed **140 tests across 8 files**, covering Fallen
Feline, copied rules text, control changes, Fizz, pending plays, play limits,
and Astral Heron. Engine and card type checks passed, as did the 15-test executable
card catalog suite. All **1,848 exact scenario bindings** were checked against the
latest available report for each file, combining these fresh focused reports with
prior reports; this is not a fresh full-suite run.

The preceding linked-suite run passed **1,680 tests across 90 files**. Engine
and card type checks passed, as did the 15-test executable card catalog suite.
That normal-timeout run passed 1,679 tests but timed out in one Unlicensed Armory
case during a long host stall. Its complete passing diagnostic run used
`--testTimeout=600000`; the repository default remains unchanged. Passing tests
do not resolve the pending topics or documents, so strict completion remains blocked.

The latest naming review closes Fallen Feline's FAQ with 18 new public-action
scenarios. A catalog spell is named when the play trigger resolves; opponents can
react before naming, but cannot queue a matching spell afterward while Feline
remains at a battlefield. Existing chain items still resolve. Names are linked
to their rules-text instance, survive movement and control changes, and do not
transfer to copied text. Tests also cover Hidden, Fizz, multiple Felines, return
and replay, suggestions, public names, and saved continuation. The List’s public tag choice, invalid tags, targeting and fresh choice on replay
also have regression coverage. Type naming and format-specific eligibility remain open. The engine accepts unambiguous catalog IDs; natural-language card
identification must be resolved by its caller.

The preceding discount review closes Astral Heron's FAQ and erratum with 25 new
public-action scenarios. Its ability triggers on the controller's first completed
card play while Heron is at a battlefield. The resolved discount reduces the next
card queued afterward by two Energy and two Power, and expires that turn. Tests
cover ordinary and effect-driven plays, older queued/resolving cards, both players'
turns, tokens, own entry, stacking, Repeat, Deflect, sacrifice costs, ability
payments, Hidden, countering, failed/cancelled finalization, source departure,
suggestions, projection, and saved continuation.

The preceding finalization review closes Crumbling Sands with 16 new public-action
scenarios. The engine records each successfully finalized spell and its chain
incarnation separately from resolved plays. Countered and stolen spells retain
their original player's history; replaying the same physical card creates another
incarnation. Tests distinguish Repeat, failed finalization, non-spell plays, turn
expiry, own targets, changing counter control, uncounterable protection, and saved
continuation. The condition is evaluated when Sands resolves, so a response can
make it true after Sands was played.

The preceding damage-replacement review closes three topics with 24 new public-action
scenarios: the Ki Barrier/Lotus Trap FAQ, combat replacement assignment, and the
Prevent rules update. Both official replacement orders execute correctly. Finite
prevention tracks its remaining budget across damage events. Combat applies the
chosen sequence during assignment, spends the minimum raw damage needed for lethal,
and does not double or prevent again when dealing the stored damage. Tests also
cover multiple replacements, Bonus Damage and original attribution, Counter Strike,
Elder Dragon, Hidden locality, countering, copies, expiry, departure, and saved-state
continuation. The broader simultaneous-replacement topic remains partial.

The preceding attachment review closes four topics with 18 new public-action
scenarios: all three Shady Spectacles FAQ questions and the token-identity patch.
Copy layers expire independently when Equipment detaches, while statuses and
older ability limits persist. Akshan's theft ends the old host's copy, and newly
copied Aphelios does not trigger from the earlier attachment event. Reattaching
creates a fresh copied Azir ability. This review also fixed Azir incorrectly
requiring Equipment when the unit chosen for his exchange has none.

The preceding replacement review closes three topics with 22 new public-action
scenarios: Deceiver's erratum, the Deceiver/Zilean FAQ example, and the distinction
between creating a token copy and applying a copy effect. Deceiver preserves the
scoring battlefield; Zilean can decline without using his once-per-turn replacement,
and replacement-added tokens inherit entry and linked follow-up instructions.
The example creates exactly two ready Reflections which later become temporary
Zileans. All eight Unleashed errata topics now have reviewed regressions. The
broader replacement topic remains partial pending its simultaneous-event audit.

The preceding copy review closed four topics with 21 new public-action scenarios:
Mirror Image, Keeper of Masks, Unleashed copyable traits, and the Radiance copy
layer clarification. The engine now copies native traits while preserving the
receiving unit's statuses and token identity. Tests exercise the separate
reflexive ability, responses, copies of copies, copied abilities and Deathknell,
Temporary, Repeat, Hidden Keeper, Breacher, Equipment text, Experimental Hexplate,
and serialization. Shady Spectacles is covered by the attachment review above.

The preceding Unleashed errata review closed Bone Skewer with 25 public-action
scenarios. Its opponent plays the selected unit to the chosen battlefield with
all costs waived, then a separate reflexive ability stuns that unit. Tests verify
optional-cost intent without spending resources or sacrificing cards, normal costs
in later play effects, Hidden plays to another battlefield, Baron entry replacement,
response windows, combat, Repeat, and saved-state continuation.

The preceding Unleashed errata review closed three topics with 18 new public-action
scenarios and reviewed existing cases:

- Death from Below now kills a battlefield unit and conditionally creates a
  separate optional reflexive ability. Its replay costs one Power of any domain,
  retains Deflect, and can be countered independently. Tests cover Might changes,
  Hourglass, invalid targets, friendly kills, stolen spells, serialization, Repeat,
  and stale abilities that cannot follow a later trash incarnation.
- Relentless Pursuit permits zero or one Equipment target. A new test rejects two
  distinct Equipment choices and permits zero even when Equipment is available.
  Existing tests cover attachment, movement, granted abilities, control, and expiry.
- Guards!'s reviewed cases prove its separate paid ready ability, response window,
  decline, Hidden placement, independent repeated tokens, Weaponmaster, and token
  entry modified by Breacher.

The preceding referent review closed two topics with 15 new public-action scenarios,
two corrected Azir scenarios, and reviewed existing cases:

- Azir, Sovereign uses his current battlefield when his attack ability resolves.
  Tokens do not move if he has left the battlefield; moving him to a different
  battlefield changes their destination. The older tests incorrectly retained
  the attack location after his departure.
- Iascylla remembers the battlefield she held and shares it with her delayed
  Main Phase ability. Tests cover departure, a different current location,
  independent holds, decline, target departure, Deflect, and saved-state continuation.
  Main Phase clears rune pools before the optional delayed choice.
- Siren's Song now moves an enemy unit that moved this turn. Tests distinguish
  effect movement from previous-turn movement and reject invalid targets.
- Yone's existing response test verifies that his damage uses current Might.

The preceding battlefield review closed six topics with 19 new public-action
scenarios and source-reviewed existing cases:

- Abandoned Hall's trigger belongs to the player whose spell resolves, including a stolen
  spell, regardless of battlefield ownership or control. Tests cover both combat
  players, local choices, decline, Repeat, two Halls, countering, and expiry.
- Default beginning-phase ability control now belongs to the battlefield
  controller. Arena and Obelisk still award their point/rune to the turn player.
  Frozen Fortress uses its controller's damage and resolves before hold scoring.
- Vendetta patch topics 28–32 now bind the corresponding lethal-damage,
  battlefield-control, target-counting, conquer-activation, and Accelerate cases.
  These bindings follow an assertion-level review of the repeated clarifications.

The preceding Unleashed review closed two more topics with 24 new public-action
scenarios and strengthened existing assertions:

- Repulse counts distinct units still chosen by the enemy chain item. Moving a
  target to base preserves that relationship; returning it to hand ends it.
  Tests also cover repeated choices, independent repeated Repulse referents,
  activated abilities, and invalidating the protected battlefield unit.
- Rift Herald's private Deathknell choice may be declined even when an eligible
  unit exists. Accepting it still requires Power and non-resource costs. The
  same private-information rule applies to Ava and Rell; revealed selections
  and unrestricted private-hand choices remain mandatory.
- Rift Herald and Double Trouble now recycle the unselected inspected cards.
  Repeated Double Trouble finishes each inspection before starting the next.

The preceding Unleashed review closed eight topics with 31 new public-action
scenarios, a strengthened pending-play test, and audited existing regressions:

- Elder Dragon retains damage attribution, changes lethal cleanup and combat
  assignment, and targets each location independently. Tests include Flash,
  Counter Strike, Hourglass, prior damage, source departure, and clearing marks.
- Jhin checks actual Energy paid for one finalized spell, even if countered.
  Tests cover its optional alternative cost, discounts, Repeat, wrong-domain
  payment, turn/player isolation, Vision, and saved-state continuation.
- Reckoner’s Arena still checks Yone’s additional conquer condition. Atakhan’s
  paid Accelerate survives sacrificing Rek’Sai, while declining it leaves him
  exhausted. Here to Help distinguishes pending, finalized, and resolved plays.
- Reviewed combat-result cases preserve No Result after attacker recall or
  mutual destruction; existing play-timing cases distinguish Legion from
  resolution-triggered abilities.

## Article-by-article audit

“Reviewed regression” means at least one verified scenario for that topic; it
does not certify every item in that article. Pending includes partial, unaudited,
unmapped, and unsupported topics.

| Source                                                                                                                           | Topics | Reviewed regressions | Pending | Superseded/editorial |
| -------------------------------------------------------------------------------------------------------------------------------- | -----: | -------------------: | ------: | -------------------: |
| [radiance-faq](https://playriftbound.com/en-us/news/organizedplay/radiance-rules-faq-and-clarifications/)                        |     16 |                   16 |       0 |                    0 |
| [origins-faq](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-faq/)                                    |     98 |                   94 |       0 |                    4 |
| [origins-errata](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-origins-card-errata/)                         |     31 |                   31 |       0 |                    0 |
| [origins-patch](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-patch-notes/)                       |     30 |                   27 |       2 |                    1 |
| [spiritforged-faq](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-faq/)                          |     28 |                   27 |       0 |                    1 |
| [spiritforged-errata](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-spiritforged-errata/)                    |     16 |                   16 |       0 |                    0 |
| [spiritforged-patch](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-spiritforged-patch-notes/)     |     12 |                   12 |       0 |                    0 |
| [unleashed-faq](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-rules-faq-and-clarifications/)                 |     21 |                   21 |       0 |                    0 |
| [unleashed-errata](https://playriftbound.com/en-us/news/rules-and-releases/unleashed-errata-updates/)                            |      8 |                    8 |       0 |                    0 |
| [unleashed-patch](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-unleashed-patch-notes/)           |     27 |                   22 |       3 |                    2 |
| [vendetta-faq](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/)                   |     34 |                   33 |       0 |                    1 |
| [vendetta-errata](https://playriftbound.com/en-us/news/announcements/vendetta-errata-updates/)                                   |      8 |                    8 |       0 |                    0 |
| [vendetta-patch](https://playriftbound.com/en-us/news/announcements/core-rules-vendetta-patch-notes/)                            |     32 |                   27 |       2 |                    3 |
| [radiance-errata](https://playriftbound.com/en-us/news/announcements/radiance-errata-updates/)                                   |      4 |                    4 |       0 |                    0 |
| [radiance-patch](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/)  |     27 |                   25 |       2 |                    0 |
| [rules-hub](https://playriftbound.com/en-us/rules-hub/)                                                                          |      5 |                    3 |       0 |                    2 |
| [deckbuilding-primer](https://playriftbound.com/en-us/news/rules-and-releases/deckbuilding-primer/)                              |      9 |                    6 |       0 |                    3 |
| [intro-article](https://playriftbound.com/en-us/news/rules-and-releases/how-to-play-get-started/)                                |      4 |                    4 |       0 |                    0 |
| [intro-pdf](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/3694623875b098a3d0daed824e242b3a0e68dae6.pdf)             |     12 |                   12 |       0 |                    0 |
| [tournament-procedures](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/861752822d217edf37d9febaeaf77a7d924c1bb6.pdf) |      5 |                    5 |       0 |                    0 |
| [tournament-october-changelog](https://playriftbound.com/en-us/news/announcements/october-2026-tournament-rules-changelog/)      |     31 |                   25 |       4 |                    2 |
| [tournament-current](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/861752822d217edf37d9febaeaf77a7d924c1bb6.pdf)    |     60 |                   29 |      23 |                    8 |
| [tournament-january](https://playriftbound.com/en-us/news/announcements/tournament-rules-january-update/)                        |     59 |                    0 |       0 |                   59 |

The tournament-procedures row retains five previously reviewed procedure groups;
the full current-policy row accounts for every numbered requirement, including
unimplemented remedies and event administration. All January groups link to a
current counterpart and remain historical evidence. Neither a source inventory
nor a passing example certifies every nested requirement.

## Source precedence and locators

Use the latest Core Rules, overlaid with subsequently published official FAQs
and errata. Do not preserve an obsolete FAQ expectation just because an existing
test asserts it. The inventory marks known superseded rulings, including the
Spiritforged copy/attachment ruling and Vendetta's partial rechoice procedure.
Imported catalog text remains evidence; authored behavior belongs in gameplay
modules.

Each entry has a stable ID, source URL through `sources`, short subject, kind,
and review status. Test bindings default to the engine package; bindings with
`"package": "decks"` run against the deck package. Native card bindings use
`"package": "cards"` and a `gameplay/cards/*.test.ts` path. The owner and exact test title
are both checked, so a same-named file in another package cannot satisfy a binding. `section` is its inventory ordinal, not a Core Rules number.
For questions, use that question's ordinal within the article; non-question
entries include the article heading. Appended topical entries use their heading.
Some Unleashed entries are rules clarification topics rather than questions.
Origins patch item 030 records the nested Card Details subsection that was missed
by the original heading-only extraction; existing stable IDs are unchanged.

## Run reviewed scenarios

From this workspace:

```sh
node scripts/check-official-rulings.mjs
```

The runner executes referenced engine, card, and deck test files through Vite+, then checks
that every exact test-name binding ran and passed. Missing, renamed, skipped,
or failing tests fail the command. It does not infer correctness from filenames
or from the presence of a card definition.

```sh
node scripts/check-official-rulings.mjs --strict
```

To validate source links and numbered-requirement partitions without executing
scenarios, use `node scripts/check-official-rulings.mjs --inventory-only`.
Add `--strict` to retain the incomplete-implementation gate; it currently fails
on the 117 pending topics. This preflight never claims test execution. Duplicate
or missing numbered requirements and broken supersession links are errors.

Strict mode additionally fails while topics remain unreviewed, partial, or
unsupported. It currently fails intentionally: conversion is unfinished.
Even after strict mode becomes green, topic-level coverage is not exhaustive
combinatorial coverage.

Status meanings:

- `regression`: a source-reviewed scenario is bound to an executable test.
- `partial`: executable examples exist, but listed parts still need work.
- `audit`: existing test files are candidates; assertions have not been audited
  against every requirement of this topic.
- `unmapped`: no reviewed test mapping yet; this does not necessarily mean the
  behavior is missing from the engine.
- `mode-gap`: requires multiplayer behavior beyond the current duel engine and team match procedures.
- `match-gap`: requires between-game match orchestration.
- `superseded`: historical expectation is replaced by a later official ruling.
- `editorial`: no independent game state transition was identified.

## Implemented regressions in this change

- October tournament changelog: 61 new scenarios implement bounded gameplay
  decision changes/rune refunds, public outside-note windows and queued additional
  turns, and correct Kennen/Endless Riches play-trigger timing. All 31 changelog
  items are inventoried; unimplemented conduct, remedy and event policies remain
  explicit rather than being inferred from ordinary engine legality.

- Skip/Endless Riches: 76 new public-action scenarios cover its full printed play
  effect and continuous abilities, the three Core Skip examples, movement/point
  event boundaries, replacement ordering and main-deck-card exclusions. The
  general Skip topic remains partial for other event/procedure types.

- Flow: 64 new public-action scenarios cover chosen alternate costs including
  non-resource payments, independent printed/granted instances, Kennen, Stargazer,
  temporary-grant lifetime, saved play origins, ownership, timing and JSON.

- Origins FAQ questions 75–81: 29 new scenarios reproduce all four combat aura
  examples, Kog'Maw's damage after healing, all six named Unyielding Spirit
  damage sources with positive controls, Cull's player responsibility, indirect
  deaths from Charm/Rebuke, Phoenix's own Hidden Blade death, and Void Gate's
  per-victim bonus. Fixed combat cleanup killing damaged units after an aura
  disappeared but before healing; ordinary cleanup still checks the resulting
  lethal damage. Optional replacement payments serialize and resume this timing.
- Origins FAQ questions 64–74: 43 new scenarios and strengthened existing
  assertions cover Ava's Hidden gear, Pack's deck/trash exclusions, Hidden global
  effects, and all four death-saving effects. Direct kills and lethal damage are
  checked at base and battlefields with ready and exhausted victims, along with
  Cruel Patron's replaced sacrifice, Hidden Blade's draw and protection expiry.
  Fixed recall events incorrectly emitted when a saved unit was already at base;
  healing and exhaustion still apply independently. Reviewed existing scenarios
  cover Hidden locality, Tideturner's exception and Ava's moving or missing source.
- Origins FAQ questions 47, 55–56, 58 and the targeting appendix: 15 new
  scenarios distinguish targets from hand selections, costs, automatic recipients,
  trigger subjects, and replacement effects, and exercise reflexive response
  windows. Reviewed existing tests cover public trash and facedown targets,
  shared sacrifices, mandatory choices, and legend selection. Dragon's Rage now
  requires an actual move by its own instruction before requesting a fight target;
  four reproduced failures covered missing, prevented, declined-payment, and
  already-completed movement. The corresponding Disintegrate and Dragon's Rage
  errata are also bound. Question 57 retains its superseded status.
- Origins FAQ questions 48–52: 23 new scenarios verify Charm's fixed destination,
  immediate Standard Moves without targeting, mandatory targets for Back to Back
  and Jayce's activated ability, partial and completely invalid targets at
  resolution, all four named optional-target errata, and Sigil's mandatory choice
  during resolution. These scenarios pass without runtime changes.
- Origins FAQ questions 43–46 and 53–54: 28 new scenarios cover all seven
  Fox-Fire Might-change examples and all 21 legal subsets, movement to a different
  battlefield, prior deaths, Might reductions, Baited Hook's missing victim,
  Dune Drake's turn-long bonus, and Ravenborn Tome's unused bonus expiring before
  a later spell. Reviewed Mutation tests verify temporary, snapshotted increases.
  These scenarios pass without runtime changes.
- Origins FAQ questions 29–42: 17 new scenarios cover capacity, burnout,
  Champion departures, banishment staging, costs, and Promising Future order.
  Reviewed existing Harrowing and Nocturne tests cover pending finalization,
  unsuccessful plays, inspection replacements, multiple Nocturnes, and Aurora's
  stopping rule. Promising Future now queues the turn player's selection last
  even when another player controls it; previously it used the caster's order.
  Question 37 is an editorial introduction to the following Nocturne rulings.
  Question 28 remains a multiplayer-mode gap.
- Origins FAQ questions 17–27: 28 new scenarios verify Hidden payments across
  all six domains, privacy, capacity, Champion Zone hiding, Legion, same-turn
  restrictions, Reaction windows, entry locations, local targets and explicit
  exceptions, token destinations, activated-ability timing, and ending-phase
  responses. Hidden gear entry and corrective recall are asserted separately.
  These scenarios pass against the current engine without runtime changes.
- Origins FAQ questions 1–16: 32 new public-action scenarios cover duel scoring,
  mixed-origin Standard Moves, effect movement, combat reinforcements, rune and
  Seal resources, Accelerate, Mighty, and Legion. Reviewed existing combat tests
  now explicitly verify neither player scores after mutual destruction or recall.
  Legal return-to-base moves are now suggested, including groups that exclude
  units prohibited from returning. The final-point topic remains partial because
  its team final-point examples now run through the team match engine. The three War examples now run through the four-player engine.
- Rengar / Mask of Foresight / Zaun Warrens: defender designation during conquest,
  then attacker designation in the following combat, each granting +1 Might.
- Radiance errata: Elnuk Herd, Last Caress, Forbidden Technique, including Hidden
  destinations, token consumption, expiration, and countered replays.
- Attached Equipment: printed Temporary is inactive, but granted Temporary is
  active and triggers before beginning-phase scoring.
- Flow: alternative costs, timing restrictions, normal spell effects, countering,
  stolen spell resolution, and banishment on chain departure.
- Seraphic Wyvern: extra exhausted runes do not change whether the original
  channel instruction succeeded for a linked fallback draw.
- Ekko, Revolutionary: a stolen Ekko replays under the activating controller.
- Rebuttal: Student triggers on resolution; Battering Ram discounts use the
  finalizing player, including countered cards.
- Smite / Zhonya's Hourglass: the affected unit's controller orders replacements;
  choosing Hourglass preserves the unit, while choosing Smite preserves Hourglass.
  Smite still applies to a later death that turn and expires at turn end.
- Empower and Disempower: persistent status, resource and non-resource costs,
  binary restrictions, Kayle's stacking/cap exception, Sanction's delayed effects,
  and Heimerdinger's borrowed dependent ability conditions.
- Mel: chosen-unit reductions, inherited Might floors, and uncounterable spells
  and abilities. Abandon still Predicts; Rebuttal may still steal the spell.
- Gangplank: targeted stun, return, and Might reduction replacements; independent
  swap amounts; absent events at minimum Might or when already stunned; unchosen
  Blast Cone/Moonfall effects; controller-ordered competing replacements; and
  the erratum's turn-end expiration. Back Off retains its play origin through
  Hidden, Fizz, and Rebuttal.
- Hidden Blade: a surviving unit still supplies its controller for the linked
  draw; a unit banished by Smite does not.
- Applied movement costs: Gravity Field charges the movement actor once per
  group; Mageseeker Investigator charges per additional unit. Standard Move
  cancellation rolls back nested resource actions. Angler Wyrm requires its
  opponent to select a movable unit; Hunker Down prevents the move.
- Deploy: battlefield-only play, no control/contest from gear alone, cleanup
  exemption, and destruction on an enemy hold. Command: Attack also verifies gear movement from base and between battlefields;
  its deck-selection mode preserves private information. Orianna multiple-type
  interactions are covered separately by the later reviewed unit/gear scenarios.
- Disarm: one summed attack trigger, legal targets and Deflect, once per combat,
  repeat triggers in later combats, and Might reduction through turn end. Four
  cards implement the printed keyword and Mech grants.
- Runeblade Anvil: permissions from own-turn and opponent-turn deaths expire
  when the next own Ending Phase begins; permissions created during that phase
  survive until the following own Ending Phase. Costs, response timing, source
  control, non-death departure, and JSON continuation have public-action tests.
- Riven, Broken Blade: modes are chosen during finalization, but her own buff is
  spent on resolution. A missing buff prevents the linked instruction; a missing
  stun target skips its linked payment. Exhaustion precedes movement, so Riven's
  trigger goes below Stellacorn Herder's trigger. Simultaneous exhaustion triggers
  remain orderable. Strigian Oracle implements the same exhaustion transition.
- Baron Nashor / Hunters' Circle / Riven, the Exile: the original play location
  determines the discount and ready-entry replacement before Baron enters a newly
  created Pit. Tests cover existing Pits, failed payments, Warden, per-turn and
  per-location discounts, tokens, ordinary ready entry, untargetability, the global
  Might aura, Pit persistence, and final-point scoring with three battlefields.
  Pit movement works through public actions, suggestions, and JSON continuation.
- Mordekaiser / Meticulous Restorationist: restricted Power can pay the alternate
  unit play during finalization, including nested resource actions and serialized
  continuation; it cannot pay spell or activated-ability costs.
- Atakhan: resources are paid before the sacrifice, with atomic failed payments,
  printed-cost discounts, replaced sacrifices, and pre-existing trash as fuel.
- Sacrifice responsibility: the defender performs Atakhan's kill. Cull the Weak
  distinguishes the player performing the kill from the spell's controller when
  evaluating Immortal Phoenix's “you kill with a spell” trigger.
- Transpositionist: replaced returns use live Might; actual returns use
  pre-departure Might. The Gangplank-to-Angler example passes, but the official
  article's inclusive threshold conflicts with the printed strict threshold;
  that topic remains partial in the inventory.

All of these scenarios use public engine actions. Saved replacement decisions
and pending plays also have JSON continuation checks. They do not validate hosted
matches or simulator UI.

## Remaining implementation families

The inventory includes behavior that needs more than card definitions: remaining
replacement and creation families beyond battlefield replacement and legend
creation, remaining Empower and Deploy interactions, remaining layer
and expiration rules, and multiplayer/match rules. General topics remain partial
even when their specific card examples already have executable coverage.
Later-set card coverage is also incomplete. Unsupported cards must continue to
fail explicitly rather than run as vanilla cards.

## Chronobreak owner-driven pending plays

Chronobreak (RAD-140) now uses its actual native definition. This is independent
of Time Warp's additional turns. Its additional universal Power equals the
number of chosen units and is paid during finalization. The chosen number is
frozen in the finalized target specification, including every Repeat execution
and later rechoices after Mystic Reversal. Total-cost discounts still apply;
zero Power chooses no units. Targets that move retain their live location;
targets that change non-board incarnations mistarget without refunding costs.

Every chosen unit is banished before the replays begin. Owners append their units
in turn order, beginning with the current turn player, and choose their own units'
order independently. Earlier owners' units are pending on the chain while later
owners choose. After the spell finishes, those pending units finalize oldest
first and enter immediately; independent play triggers wait until all older
pending units have finalized. Each owner may use the unit's previous location or
their own base. Another controlled battlefield is not a substitute, and a unit
cannot enter another player's base. Ordinary restrictions and mandatory
additional costs still apply when base costs are ignored.

Thirty-two public-action cases cover both actors, the official three-owned plus
two-stolen-unit example, independent Lecturing Yordle play abilities, ordering
permissions and invalid orders, same-location/base choices and suggestions,
new-incarnation damage/buff removal, tokens ceasing, countering, movement and
mistargeting responses, discounted Power, failed additional costs, Repeat,
Mystic Reversal and JSON continuation between owner choices. A packaged API
smoke exercises both actors. Four-player modes remain separate implementation gaps.

Source: [official Radiance Chronobreak ruling](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/)
and [Core 303.2.a, 337, 354–359 and 428](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).

## Conditional scope, pending targets and negated kills

Rogue Assassin is now implemented for all three official printings. Its own-turn
clause gates both moving and readying; its Empowered clause gates only readying.
Ordinary conditional instructions still choose legal targets during finalization;
this is distinct from inactive dependent-keyword text. A unit must occupy the
ongoing showdown, including a non-combat showdown. Sixteen native cases cover both
turn players, both Empowered states, the truth table, Vilemaw-negated movement,
reaction mistargets, targets, focus/exhaust costs, suggestions and JSON. The linked
ready instruction retains the selected unit after the ability itself moves it.

Ten pending-target cases exercise actual public actions. Eight native Promising
Future cases check that Wind Wall, Mystic Reversal and Not So Fast reject pending
spells/cards, but accept the corresponding finalized spell; pending units are not
board-unit targets. Two isolated Core abilities check pending triggered abilities
during cost payment: an Add reaction cannot choose the pending ability, then can
choose the finalized ability. These hypothetical definitions are labeled and do
not assert that the printed cards have those abilities. No target-legality engine
repair was needed.

The FAQ's hypothetical unit reading “I can't be killed” now has engine support.
Its passive prevents the kill event before replacements: Hidden Blade still
performs its linked controller draw, Hourglass is not spent, and Deathgrip's
“if you do” bonus does not happen although its independent draw does. The unit
cannot pay a kill cost, can still be returned or banished, and can retain lethal
damage without an infinite cleanup loop. Fourteen isolated-prohibition scenarios
exercise these boundaries using native spells and costs; printed metadata stays
unchanged. Existing reviewed cases retain moved/departed targets, Repeat, surviving
replacements and Smite banishment. The broader Unleashed linked-abilities topic
remains partial pending a dedicated identity/copy review.

Sources: [Core 135.2.b.5.b, 355, 359.3.e.6/.14 and 054](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf),
[Radiance conditional-scope, pending-target and ignored/negated updates](https://playriftbound.com/en-us/news/announcements/core-rules-radiance-patch-notes-effective-october-16-2026/),
and [Vendetta's four linked-instruction examples](https://playriftbound.com/en-us/news/rules-and-releases/vendetta-rules-faq-and-clarifications/).
