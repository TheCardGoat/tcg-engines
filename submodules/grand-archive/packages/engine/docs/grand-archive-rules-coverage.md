# Grand Archive Rules Coverage

This document describes the current coverage contract without duplicating thousands of lines of
source-specific audit notes. The authoritative per-rule status is
[`../reports/comprehensive-rules-audit-status.json`](../reports/comprehensive-rules-audit-status.json),
and `pnpm run audit:rules:complete` validates it against every rule-bearing section in
the official mirror.

## Review baseline

The audit records the content fingerprint of the official rule text last reviewed.
The initial fingerprints preserve the pre-refresh `5d48953d` baseline; they do not
certify later changes. A refreshed rule under the same heading becomes `stale`,
and a new section becomes `pending`, until its behavior and evidence are reviewed.
Image-only headings attach to the preceding named section; image-host changes do
not change a rule's identity. All mirrored rule pages are audited, including pages
missing from the official table of contents.

Evidence must resolve to an existing document and checkpoint label. This checks
provenance, not that a test passed: the separate gameplay suite must also pass.
Executable catalog definitions and coverage markers alone do not establish full
catalog correctness.

Run these commands instead of copying the numbers into another report:

```sh
pnpm run audit:rules
pnpm run audit:rules:complete
pnpm run ci-check
```

## What Implemented Means

A rule unit may be marked `implemented` only when the engine has all of the following:

1. A typed representation for the rule or a documented reason that no runtime state is required.
2. An authoritative production owner under `src`, rather than logic duplicated in a simulator,
   test helper, or bot.
3. Admission and failure behavior that rejects illegal commands or malformed executable data.
4. Behavior-focused evidence through the production runtime for rules that affect gameplay.

Catalog admission proves that a card is structurally executable. It does not, by itself, prove
that every sentence was compiled with perfect semantics or that every interaction among cards has
been tested.

## Coverage Owners

| Rules family | Primary engine owners | Representative evidence |
| --- | --- | --- |
| Formats, setup, players, and outcomes | `src/procedures/game-flow`, `src/game` | `pregame.test.ts`, `game-ending.test.ts` |
| Card characteristics, types, and zones | `src/game`, `src/kernel` | `catalog-admission.test.ts`, `double-faced-rules.test.ts`, `zone-operations.test.ts` |
| Hidden and public information | `src/projection`, `src/log` | `view-permissions.test.ts`, `private-zone-rules.test.ts`, `log-projection.test.ts` |
| Timing, Opportunity, phases, and turns | `src/procedures/game-flow` | `turn-phase-sequencing.test.ts`, `phase-ending.test.ts`, `phase-skips.test.ts` |
| Activation, materialization, costs, and payments | `src/procedures/activation`, `src/commands` | `activation-payment.test.ts`, `cost-rules.test.ts`, `legal-command-enumeration.test.ts` |
| Effect and Effects Stack resolution | `src/procedures/effects`, `src/procedures/decisions` | `effect-activation.test.ts`, `stack-targeting.test.ts` |
| Combat, retaliation, damage, and weapons | `src/procedures/combat` | `attack-rules.test.ts`, `retaliation-keyword-scope.test.ts`, `weapon-participation.test.ts` |
| Abilities, keywords, and triggers | `src/rules/abilities` | `ability-layer.test.ts`, `trigger-abilities.test.ts`, keyword-specific regressions |
| Continuous rules and state-based checks | `src/rules/state` | `continuous-timestamps.test.ts`, `state-based-order.test.ts`, `characteristic-layers.test.ts` |
| Replacement and prevention effects | `src/rules/replacements`, `src/kernel` | `replacement-effect-execution.test.ts`, `replacement-capacity.test.ts`, `pre-commit-replacements.test.ts` |
| Persistence and resumable choices | `src/snapshot`, `src/procedures/decisions` | `snapshot-admission.test.ts`, continuation tests, opt-in snapshot fuzzing |
| Simulator and automated-player contracts | `src/projection`, `src/testing`, `src/automation` | test-engine, catalog-match, and deterministic bench tests |

The evidence labels in `comprehensive-rules-audit-status.json` are stable historical checkpoint
names. This table maps those checkpoints to the current post-reorganization owners; file moves do
not require rewriting 300 rule statuses.

### Mandatory plays during resolution

Checkpoint: `Mandatory plays during resolution`.

[Activation 1.2–1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
and [Materialization 3–3.3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization)
require a legal declaration and payment. For a single immediate play by the
chooser, the engine excludes cards it can prove impossible before offering a
choice. [Searching and Finding 3–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding)
still governs private searches. A mandatory play checks the current state again
after earlier payments. Other instructions continue if a play is impossible.

`src/procedures/effects/effect-activation.test.ts` covers missing elements,
discounts, targets, cost waivers, and required alternatives. The engine tries
bounded variable values and distinct mode choices before it checks
[targets](https://rules.gatcg.com/game-mechanics/game-mechanics-objects-and-targeting#target).
Each later choice sees the earlier bindings. Groups must pass the same checks
as a submitted command, including zone owner, shared characteristics, totals,
extremes and incompatible sacrifices. The engine checks each complete
declaration against fixed payment requirements without spending resources.
Tests include a legal answer beyond the limit used for suggested commands.

[Rolling Chorus](https://index.gatcg.com/card/rolling-chorus) tests reject
targets from different graveyards. They verify the draw threshold with
7 + 7, 7 + 8 and a single 15. When a response removes the 8, only the 7
counts at [resolution](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution#checking-resolution).
False Tidings tests cover a legal opponent with no Crystal to transfer, a
reserve shortfall, and loss of the Crystal before resolution.
`src/procedures/effects/optional-activation-elements.test.ts` checks both seats,
two successive payments, continuation after a shortfall, and restored decisions.
`src/commands/effect-activation-preview.test.ts` checks explicit waivers.

[Coronal of Rejuvenation](https://index.gatcg.com/card/coronal-of-rejuvenation)
can play a card banished to pay its materialization cost. The payment stays
linked when the item enters the field. Its sibling card tests cover preserved
cards, Floating Memory, random memory and cards banished on entry. A card
banished by a different source stays unavailable.
`src/commands/materialization-preview.test.ts` verifies that the independent
preserved-card choice can be checked without shuffling memory.

Beseech the Winds also checks extra reserve, sacrifice and banishment costs.
Its tests keep payable alternatives available, reject cards split across two
graveyards when one is required, and prevent a single Fire card from paying
both Floating Memory and Dragon's Dawn. Dragon's Dawn and Venous Core tests
submit the command from the preview after a public selection.

For each legal declaration the engine checks the memory or reserve still
available. `src/commands/materialization-affordability.test.ts` covers both
payable and unaffordable bounded variables and optional modes. The activation
tests also combine fixed reserve payments, optional costs, alternatives and a
required regalia return. An activation that uses memory accounts for eligible
Floating Memory before any random payment.

The Weiss Knight tests start with two legal [Command attackers](https://rules.gatcg.com/glossary/keywords-and-abilities#command).
March On needs at least one payable declaration. The chosen ally rests and
receives the [Unblockable](https://rules.gatcg.com/glossary/keywords-and-abilities#unblockable)
benefit when it is Weiss Knight. The tests check Taunt and
[Intercept](https://rules.gatcg.com/glossary/keywords-and-abilities#intercept)
before and after expiry. Intercept still triggers, but the redirect fails.

The [Argus](https://index.gatcg.com/card/argus-allseeing-giant) tests check
the exact names Crystal of Argus and Eye of Argus. Neither relic has an
Argus subtype. Each pays three reserve from the controller's material deck.
[Avatar of Suzaku](https://index.gatcg.com/card/avatar-of-suzaku) tests
check the two-counter limit with and without Guo Jia. Both suites include a
mandatory play with exactly enough reserve and with one too few. The engine
checks the remaining reserve after a deterministic contribution on a copy
of the payment state. Art of War tests check one contribution against a
memory shortfall with and without Floating Memory, before any shuffle.

[Piccarda, Night Rider](https://index.gatcg.com/card/piccarda-night-rider)
can pay four of seven reserve with static counters. Her tests submit a
listed payment of four counters and three hand cards. The command search
tries each counter total before different allocations of the same total.
It checks the remaining reserve after paying the counters. The tests cover
a single candidate, a crowded field and a shortfall of one card.

The command list includes examples of complete split payments. The engine
checks the cost on a copy of the state after each payment. Tests cover
both players paying with up to nine Floating Memory cards and two Art of
War contributions. [Clarent, Reimagined](https://index.gatcg.com/card/clarent-reimagined)
requires the named Sword before the player can use a second Sword.
The same tests check a restored announcement with a zero or one-counter
[Temporal Spectrometer](https://index.gatcg.com/card/temporal-spectrometer).
The Dragon's Dawn test submits the listed command and checks that its Fire
cards are distinct from the card spent for Floating Memory.

The payment preview uses the same cost steps as a submitted command. It
tries up to 256 steps per contribution when it checks a mandatory play.
If it needs more steps or a private choice, it keeps the candidate available.
The reserve check also leaves multiple dependent contributions open.
These limits apply to payment examples. The engine considers all finite
declarations until it finds one that can work. A payment preview stops
before a choice that depends on a random result.

### Target restrictions, damage prevention and hit recipients

[Target 1–1.1](https://rules.gatcg.com/game-mechanics/game-mechanics-objects-and-targeting#target)
requires a legal object of the specified type. Baby Blue Slime can protect
another ally. The compiler preserves an explicit subtype in “another target
Slime ally” and no longer treats “Another” as a subtype. Card tests also check
[prevention 4–8](https://rules.gatcg.com/game-mechanics/game-mechanics-damage-prevention),
including the modified life check in the [Golden Bishop ruling](https://api.gatcg.com/cards/golden-bishop).

[Hit 1–4](https://rules.gatcg.com/glossary/game-terms#hit) distinguishes
the attacker from the unit it hit. The death replacement on
[Corhazi Arsonist](https://api.gatcg.com/cards/corhazi-arsonist) and
[Xiao Qiao](https://api.gatcg.com/cards/xiao-qiao-cinderkeeper) now follows
that unit. Tests verify banishment, absence of the On Death effect and expiry
on a later turn.

[Activated abilities 1–5](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities)
pay costs before resolution. Revoker Bell tests track the exact source that
must leave to return the card. Speed Potion tests restore the end phase and
check [Agility 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities#agility-n)
with zero, one, three and five cards in memory on either player's turn.

### Glimpse count replacements

[Glimpse 1–2](https://rules.gatcg.com/glossary/game-terms#glimpse) uses one
look and one reorder. When a [replacement effect](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-replacement-effects)
changes the count for the same player, the engine updates the original event.
This preserves the chosen order, the applied replacements and the effect that
must continue after the reorder.

Myopic Lens and Orbiting Cosmos tests resolve both orders. Cosmic Astroscope
tests cover a declined replacement and the controller restriction. Moonveil
Android checks that completion triggers once. Alice tests check the new top
card after reordering. Nurture Crops tests exercise
[Gather 1–3](https://rules.gatcg.com/glossary/game-terms#gather).

### Variable payments and cards played from banishment

[Card Activation 1.1, 1.3, 1.7–1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
separates announcement, cost parameters and payment. Tests cover a declared
X larger than the number of cards banished for Lost in Thought, reordering
before the optional load on Sidereal Spellshot, and the additional X + X on
[Awaken Ombre](https://api.gatcg.com/cards/awaken-ombre). A reserve waiver
leaves this additional cost in place. Rebounding Gust checks the declared
target. Recursive Confidant tests check the exact permitted card and expiry.

Seething Intercession and Desperate Cavalier now use one instruction to
banish the available top cards. Each permission and damage cost belongs to
the specific card in [banishment](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones).
The original zone and identity determine whether that cost applies when
announcement moves the card onto the stack. Other conditions still use
the state after announcement. Tests check the last card, a card that leaves
and returns, a prevention shield, and the separate three-use Jin discount.

### Combat modifiers and ending combat

[Continuous effects](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects)
and the [Charged Mannequin ruling](https://api.gatcg.com/cards/charged-mannequin)
apply to the current field. The Powercell tests use both a token and Mercurial
Heart. They check the loss of the bonus before the sacrifice ability resolves.
Wingpeak Patriarch and Direwolf Alpha check the other ally's subtype, control
and actual combat damage with one source and with two.

Inspiring Call checks the attacking unit, the turn of the attack, exact reserve
and the draw into memory. [Ceasing Edict](https://index.gatcg.com/card/ceasing-edict)
tests each direction with and without Kongming. [Eminent Lethargy](https://index.gatcg.com/card/eminent-lethargy)
tests the attack cost for the caster and the opponent. Both cases check the
pending Fireball and the damage after restoring the response window. Ending
combat banishes that activation. Outside combat, it resolves normally.

### Eligibility and restricted memory payments

[The Elysian Astrolabe](https://api.gatcg.com/cards/the-elysian-astrolabe)
must be the last card in a material deck that started with twelve cards.
Beseech the Winds tests check both sizes, with and without another legal
card. An effect that grants activation still checks phase restrictions.

The [Sealed Blade ruling](https://api.gatcg.com/cards/sealed-blade-doa)
requires Floating Memory for extra memory and disallows non-memory
surcharges. The same calculation supplies mandatory choices, payment
previews and submitted commands. Tests cover insufficient Floating Memory,
Art of War, both surcharge types and a restored materialization.
[Orchestrated Seizure](https://api.gatcg.com/cards/orchestrated-seizure)
can supply Floating Memory from an opponent's graveyard during the
controller's next materialize phase. The tests submit the preview with
only opposing cards, only the player's cards and a mix. They reject a
repeated card, a card in hand, a nonmatching card and use outside the phase.
When 24 opposing cards qualify, the 24 single cards and 276 pairs alone
exceed the search limit. The engine tries each number of cards first.
The test submits a listed three-card payment for Sealed Blade with command
limits of 1, 4 and 256. The Eight of Hearts test checks that a short search
can find a two-ally payment and a full search retains both one-ally choices.

## Stable Evidence Labels

The machine-readable audit uses these labels to retain the semantic checkpoint reviewed for each
rule unit. They are grouped into the current owners in the table above.

- `Ability lifecycle, tracking, and restrictions`
- `activation and entry keyword cluster`
- `Aenean Progression`
- `Aethercalling and Loaded Cards`
- `Agility`
- `all-zone bonus restrictions`
- `all-zone bonus restrictions and Class Locked`
- `Ambush and Steadfast`
- `Brew`
- `Bulwark`
- `Card characteristics and double-faced cards`
- `Card types, functional subtypes, and supertypes`
- `Card/object information, last-known information, and copies`
- `Cascade`
- `Cleave`
- `Combat phase, declaration, retaliation, and damage`
- `Counter lifecycle and inherent counter abilities`
- `Critical, Commanded Will, and Divine Relic`
- `Damage and damage prevention`
- `Distant and durability counters`
- `Draw, Main, and End`
- `Drawing cards`
- `Efficiency`
- `Elysian Aura`
- `Ending phases and turns`
- `Exalted and Norm element enablement`
- `Facing and end-of-game disclosure`
- `Field, Effects Stack, Intent, and information visibility`
- `Foster`
- `Game, replacement, and continuous effects`
- `Glossary terminology and categorical type list`
- `Imbue`
- `Inherited Effect`
- `Inherited Effect; generated lineage; host incarnation`
- `Intercept`
- `Lineage`
- `Link`
- `Link Shield reference substitution`
- `Main Deck, Material Deck, and Pantheon`
- `Masteries and named mastery state`
- `Match formats and pre-game setup`
- `Miscellaneous rules, special actions, and state stabilization`
- `Multiple Command abilities`
- `Multiple Prepare abilities`
- `named trigger keyword family`
- `Objects, non-objects, targeting, and redirect`
- `Ordered private placements`
- `Parameterized keyword provenance`
- `Player-owned destination zones`
- `Players, objectives, and ending the game`
- `Playing cards lifecycle`
- `preservation, payment, and combat permission keyword tail`
- `Pride and obedience`
- `Printed card parts`
- `Properties, orientation, and rules-derived states`
- `restricted destinations and Renewable regression`
- `restriction, payment, and protection keyword cluster`
- `Shared game-zone and object-specific-zone contract`
- `Shroud, Stealth, and True Sight`
- `Skipping phases`
- `Statuses and Crowd's Favor`
- `Timing, Opportunity, and special play permissions`
- `Token classification, control, and lifetime`
- `Turn order and phase boundaries`
- `Vigor`
- `Wake Up, Materialize, and Recollection`

## Coverage Boundaries

The completed audit means the current local rules mirror has no known unowned rule section. It does
not mean:

- every possible combination of catalog cards has a dedicated test;
- future cards cannot require a new combination of effect primitives;
- a successful parse guarantees the intended semantic interpretation;
- official rules changes are covered before the mirror is refreshed;
- the browser simulator, networking, persistence service, or replay UI is complete;
- opt-in fuzz and performance workloads run on every ordinary CI invocation.

When a new card exposes a shared rule gap, fix the owning engine path and add the card-backed
regression together. Do not add a card-only workaround or infer behavior from Index text at runtime.

## Updating Coverage

1. Refresh the official mirror through the Grand Archive rules skill.
2. Run `pnpm run audit:rules:list` and inspect every new or changed rule-bearing section.
3. Implement the rule in its architectural owner and add behavior-focused evidence.
4. Update `comprehensive-rules-audit-status.json` only after the evidence exists.
5. Run `pnpm run audit:rules:complete` and `pnpm run ci-check`.

The roadmap strengthens this process by fingerprinting rule content, so changed prose under an
existing heading cannot retain an old status silently.

## October 2026 review

Checkpoint: `October 2026 damage and editorial review`.

Compared the previously audited `5d48953d` mirror with the refreshed official
September 17 rules. The following units were reviewed individually; other stale
or pending units retain their unresolved status.

| Unit | Changed requirement and evidence |
| --- | --- |
| Counters / Damage | Rule 3.a makes damage counters on non-champions inert. `damage-counter-separation.test.ts` now exercises public actions for inert counters, separate temporary damage, moving counters, JSON restoration, and end-phase clearing. Native state, state-based actions, counter queries, and viewer projection preserve both properties. |
| Damage / General Rules | Rule 10.a.ii explicitly identifies the ally as the sole combat damage source. `proposeGrandArchiveCombatDamage` sources attack and retaliation events from their respective unit IDs; combat and keyword tests cover that path. Rules 12–13 use temporary damage for allies and permanent counters for champions, now represented separately. |
| Counters / Wither | Clarified per-object payment. `wither.test.ts` checks full payment for each object, rejects partial payment, sacrifices only the declined object, and removes surviving counters. |
| Counters / Bulwark | Changes only capitalization. Existing keyword/replacement coverage still checks mandatory prevention, one-counter consumption, and unpreventable damage. |
| Champion / General Rules | Moves the lineage element-identity rule from the Leveling Up paragraph into General Rules 9. `game/elements.ts` includes the base and inner-lineage champion elements; `element-enablement.test.ts` and `materialization-elements.test.ts` cover the lineage behavior. The Exalted change is reviewed under the separate correction checkpoint below. |
| Mastery / General Rules | Adds permission to use any physical token as a visual representation. Simulator mastery is a player-state property backed by its rules definition, not an inventory requirement; mastery direction, counters, and snapshot tests cover this representation. |
| Players / General Rules | Adds an introductory sentence without changing the operative rules. No runtime change required. |

Validation: `fix-damage-engine-2.log` records 976 passing engine tests and three
existing optional skips. `fix-damage-projection.log` additionally verifies that an
Item made into an Ally reports the current functional damage type to viewers.
These checks do not certify the remaining card coverage or hosted release gates.

Checkpoint: `October 2026 bestowment and time distortion review`.

- **Bestowing Boons:** `proposeGrandArchiveBoonBestowment` checks the face-down
  Pantheon origin, timing, elements, play/bestow restrictions, modes, variables,
  targets, cost ordering, and full payment before committing the stack item.
  Bestowment closes Opportunity; resolution returns the card face up and emits
  `boon-gained` only on success. `pregame.test.ts` covers bestowment transitions,
  atomic additional costs, timing and registration restrictions;
  `level-locked.test.ts` checks the Level Locked boundary. These suites pass in
  `current-rules-reviewed.log` (the separate duplicate-distortion assertion was
  then corrected and rerun).
- **Time Is Distorted:** `time-distortion.test.ts` now repeats the effect twice as
  well as once. It verifies that the second application emits no change, JSON
  restoration preserves the rule, the normal materialize phase is skipped,
  exactly one materialize phase follows Main, and the extra phase proceeds to
  End rather than Recollection. All three tests pass in
  `current-rules-time-distortion.log`.

Checkpoint: `October 2026 Exalted and Taunt corrections`.

- **Special Elements / Exalted and Parts of a Card / Element:** the refreshed
  rules explicitly allow an Exalted champion to enable Exalted. The previous
  helper discarded that element, and two tests encoded the old interpretation.
  Element enablement now includes every champion/lineage element and unlocks
  Exalted for any advanced element. Tests cover an Exalted current champion,
  an Exalted champion in the inner lineage, a basic-only champion, and non-champion
  lineage cards; card activation, materialization, and effect activation use the
  same helper.
- **Taunt:** the refreshed wording includes attackable objects, not just units.
  Attack declaration now includes awake Siegeable Domains with Taunt. The new
  fixture refuses bypassing the awake Domain, permits attacking it, checks the
  resulting durability loss, and permits bypassing it while rested. Stealth
  restrictions continue to apply only to units, matching ordinary attack
  target legality.

The three failing assertions were reproduced before the production corrections
(`current-rules-regressions-before.log`). The five focused engine suites then
passed all 53 tests (`current-rules-regressions-after.log`).

Checkpoint: `October 2026 Intent control correction`.

Intent rule 4 assigns every entering card/object to the host champion's
controller. The public-action regression in `game/shared-zone-control.test.ts`
previously left an action controlled by its caster after moving it into the
opponent's Intent. The effect producer now records the host's controller, and
kernel movement/creation enforce that entry rule independently of ownership.
The existing projection test now checks native control as well as viewer grouping.
The before run reproduced both failures; the corrected kernel/control/timestamp
suites pass all 106 tests (`intent-control-before.log`, `intent-control-after.log`).

Checkpoint: `October 2026 unresolved source and combat rules`.

The reproducible script `output/grand-archive-readiness/remaining-rules-probe.mjs`
(at repository root) records its results in the adjacent JSON file. These units
are reviewed as **partial**, not certified by their generated definitions:

- **Divine Comedy:** gaining the mastery through a public action succeeds, but
  enumeration offers no activation and using the champion as source fails.
  `activate-ability` requires an object ID and active object ability; it does not
  admit non-object mastery sources. Separately, the compiler wrongly scoped the
  first-activation discount to a turn. Compiler regressions now require game
  scope. All four pages, counters, copied activations, negation, payment and
  source identity still need public-action acceptance before this unit closes.
- **Shifting Currents:** the original probe rejected its pending trigger when
  targeted by Spell source. This is repaired in the later `October 2026 mastery
  source characteristics` checkpoint; the original failure remains in the audit
  evidence.
- **Spellshroud:** existing kernel tests cover card activations, object abilities,
  triggered Spells and resolution-time protection. The clarified inclusion of
  ability activations is already represented. Non-object mastery source subtype
  propagation for mastery triggers is repaired in the later source-characteristics
  checkpoint. Keep this broader unit partial until Divine Comedy's missing
  activation path also has public-action acceptance.
- **End of Combat Step:** the original public attack retained attacking/defending
  roles during its On Hit response window. This is repaired in the later
  `October 2026 end-of-combat cleanup` checkpoint, including Intent movement,
  replacement decisions and returning to Main only after the response window.


Checkpoint: `October 2026 Link Shield interpretation gap`.

The current [official Link Shield entry](https://rules.gatcg.com/glossary/keywords-and-abilities#link-shield), checked live on 15 October, contains overlapping sacrifice wording: rule 1 describes both sacrifice substitution and destruction with temporary-damage removal, while rule 2 explicitly prescribes sacrificing the shield for an effect or cost. The engine currently substitutes a sacrifice for a sacrifice and clears temporary damage only for destruction. Existing reference-substitution tests pass, but they do not settle the changed sacrifice/damage wording. Keep this unit partial until the overlap is resolved and the chosen behavior has a regression; do not silently certify the old interpretation against the new fingerprint.

Checkpoint: `October 2026 Link Shield sacrifice groups`.

Link Shield 2.1 separately forbids selecting the shield together with its host for one multiple-sacrifice requirement. A public-action regression linked the real AquaTech Shield and found that a two-object payment succeeded when the shield was submitted first, but failed when its host came first. Cost validation now checks the whole group before applying any payment events, for both selected and bound-subject sacrifice costs. Seven tests cover both submission orders, native preview, JSON restoration, rollback, unrelated second objects, and ordinary Link without Link Shield. Evidence is in `game/link-shield-sacrifice-group.test.ts` and repository `output/grand-archive-readiness/link-shield-group-*.log`.

This did not complete Link Shield. At this checkpoint, the separate resolution-choice probe still accepted the same forbidden pair when the shield was submitted first (`output/grand-archive-readiness/link-shield-selection-probe.json`). The later resolution-choice checkpoint below repairs that counterexample. The damage-removal interpretation also remains unresolved: the [official PRD release notes](https://www.gatcg.com/article/asphodel-paradise-release-notes), published 21 August 2026 and rechecked on 15 October, describe temporary-damage removal for sacrifice as well as destruction, while the current comprehensive entry retains its overlapping wording. Keep the audit unit partial.

The same official page's Link rule 1.a explicitly designates the target of a Link as its linked object. Thus the singular subject returning C for B in A→B→C is consistent with B's own Link. The confirmed defect is the separate bilateral `linked-to` collection. The probe now arranges actual Unit Link abilities with valid field hosts, rather than only untyped host IDs.


Checkpoint: `October 2026 bilateral Link collections`.

The [Linked / Linked to rules 1–2](https://rules.gatcg.com/glossary/game-terms#linked-linked-to), checked live on 15 October 2026, define a bilateral direct relationship. The native collection now tests legal Link edges in either direction without traversing another edge. It shares the existing Link legality check, including target departure/reentry and current keyword/type legality, and carries continuous-derivation guards through that check. Loaded, Inner Lineage and Intent host relationships remain separate. The singular designated `linked-object` subject is unchanged, as required by [Link rule 1.a](https://rules.gatcg.com/glossary/keywords-and-abilities#link).

`game/linked-collection.test.ts` establishes A→B→C through public activations and proves B's effect reaches A and C, A's effect does not reach C, and B's designated-object effect reaches C alone. Further tests cover multiple incoming links, membership filtering, continuous power evaluation, unrelated hosted cards and host departure/reentry before state-based cleanup. Eight new tests pass; the focused Link/keyword set passes 54 tests, and five affected catalog files pass 52 tests (`linked-collection-focused.log`, `linked-collection-cards.log` under repository `output/grand-archive-readiness`). This closes the collection audit unit, not the separate Link Shield interpretation gap.


Checkpoint: `October 2026 mastery source characteristics`.

The official [Mastery / Shifting Currents rule 1](https://rules.gatcg.com/game-mechanics/game-mechanics-mastery#shifting-currents), checked live on 15 October 2026, identifies its Mage/Spell characteristics despite mastery being a non-object function. Source filters now read the mastery definition without creating a card instance. Composite characteristic filters work; unrelated subtypes and field-object filters do not match. Trigger announcement, resolution and copy retargeting also carry the original mastery subtype, including after the player replaces their mastery. This follows [Spellshroud rules 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#spellshroud): both initial protection and protection gained in response make the Spell target illegal.

`rules/abilities/mastery-source.test.ts` contains 11 public-action regressions: printed source classification and negative filters, protected-target rejection without mutation, removal of triggers with no legal targets, non-Spell mastery permission, resolution revalidation across snapshot restoration, source preservation after mastery replacement, and an opponent's copied trigger with optional retargeting across a JSON snapshot. The original five regressions fail before the fix (`mastery-source-before.log`); all 34 focused tests across mastery rules/counters/directions, Spellshroud and stack copies now pass (`mastery-source-focused.log`). Engine types pass (`mastery-source-types.log`), and the original probe now accepts the Spell-source target (`remaining-rules-after-mastery-source.json`). Together with existing direction/adjacency/replacement tests this closes Shifting Currents. Divine Comedy activation remains missing, so the broader Spellshroud unit remains partial pending that activation acceptance.


Checkpoint: `October 2026 end-of-combat cleanup`.

The official [End of Combat Step, General Rules 1.a–d and 2–2.a](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-end-of-combat-step), checked live on 15 October 2026, separates end-step turn-based actions from returning to Main. The runtime now announces damage triggers, completes state-based checks and their triggers, removes combat roles and processes Intent departure before players respond. It keeps the combat end step active until the stack is empty and consecutive Opportunity passes finish. Forced phase/turn ending continues through the existing immediate termination procedure.

A native `combat-cleanup-started` event persists a one-time dispatch marker in combat state. If an Intent move pauses for a replacement decision, the remaining kernel continuation resumes after restoration without replaying the cleanup. The event is deliberately omitted from player logs; existing visible card movements and combat completion remain logged.

`procedures/combat/end-combat-step.test.ts` has six public-action tests. Four reproduced the pre-fix role/Intent timing defect (`end-combat-step-before.log`). The expanded suite proves hit/death/cleanup event order, Intent departure before its own trigger resolves, JSON restoration, optional replacement acceptance and refusal, early combat termination, and both empty-stack Opportunity passes before returning to Main (`end-combat-step-expanded.log`). The full engine passes **1,007 tests with three existing skips** (`end-combat-engine-full.log`); the stronger final empty-stack assertions also pass in the focused rerun. Five affected catalog files pass **41 tests** (`end-combat-card-tests.log`); the adapter passes **107 tests** (`end-combat-adapter-tests.log`). Engine/adapter types and the engine distribution build pass. The original probe confirms cleared attacker/defender roles while On Hit remains pending (`remaining-rules-after-combat.json`). This closes the End of Combat Step audit unit; it does not prove hosted reconnect or cross-version match continuation.


Checkpoint: `October 2026 Divine Comedy page prerequisites`.

The official [Mastery / Divine Comedy rules 2.a–c](https://rules.gatcg.com/game-mechanics/game-mechanics-mastery#divine-comedy) restrict only opponents' even-reserve-cost **cards**, and rule 2.b.ii requires actual destruction directly into the graveyard before adding the separate Recover 4 trigger. The compiler now emits an opponent/card restriction and a reflexive follow-up with an explicit destruction-result requirement. Replaced banishment or prevented movement cannot satisfy that requirement. Spell classification follows the initial reflexive action; its consequence is a separate stack layer.

Generated reflexive triggers now support a native mastery source identity, without creating a card instance or substituting the champion. The mastery regression verifies separate stack timing and source preservation across JSON restoration. `rules/abilities/mastery-source.test.ts` and `kernel/engine.test.ts` pass **110 tests** (`divine-reflexive-engine-focused.log`). The new mastery regression failed before the repair with `reflexive trigger without source object` (`mastery-reflexive-before.log`).

`packages/cards/src/cards/PRD/masteries/divine-comedy-pages.test.ts` isolates actual compiled page effects in fixture actions: eight public-action cases cover opponent-only/card-only restrictions and expiration, separate recovery timing, recovery negation, Spellshroud announcement rejection, banishment replacement, and acceptance/refusal of destruction prevention across JSON restoration. Four original cases failed before the repair (`divine-pages-before.log`); the expanded eight pass (`divine-pages-expanded.log`). Two compiler regressions also pass within the 164-test compiler suite. Engine and card type checks pass.

**Divine Comedy remains partial.** These fixture actions do not establish native mastery activation, its payment and first-activation discount, once-per-turn limit, Cascade progression, page 4, or copy/negation semantics. Do not count them as complete behavior coverage for the mastery. The broader Spellshroud unit likewise remains partial until the real non-object activation path is exercised.

The final card/compiler/manifest validation passes **175 tests across four files** (`divine-pages-final.log`). Generation is reproducible across two consecutive runs at `07ab8bd52d2cb3c23bffb83f5fdeb3ef97b2b8b4ec3dad4264013790dc36276d` (`divine-pages-generation-verify.log`). The rules gate remains 302 implemented / three partial, with no stale or missing units. Refreshing the card coverage report updates the compiled effect signature without claiming new coverage: 1,337 untested abilities and seven uncovered ability-free cards remain (`divine-pages-coverage-gate.log`).


Checkpoint: `October 2026 native mastery activation`.

The official [Mastery / Divine Comedy rules 1–2.e](https://rules.gatcg.com/game-mechanics/game-mechanics-mastery#divine-comedy), [Cascade rules 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#cascade), and [Spellshroud rules 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#spellshroud) now have native activation acceptance. The existing `activate-ability` command accepts exactly one object source or named mastery. The actor must own that mastery. Shared activation processing enforces the champion restriction, slow timing, costs and modifiers, targets, and usage limit. Mastery identity and acquisition timestamp survive on stack bindings; original activations determine Cascade, while copies do not advance it. Rule collection accepts the non-object source without substituting a champion or assigning a zone. The adapter exposes a source-free action with independently selected reserve payment and native target declarations.

Native tests reproduced two additional defects beyond the absent command: page 4 attempted to read an undeclared X, and the printed non-negatable activation flag was ignored (`mastery-activation-before.log`, `mastery-activation-expanded-before.log`). Page 4 now derives X from the actual counters-removed result, and negation honors the original activation's flag while allowing its copies to be negated.

`packages/cards/src/cards/PRD/masteries/divine-comedy.test.ts` contains **12 public-action tests** covering the free first activation, paid later activation across restoration, once-per-turn restriction, Dante Bonus, slow timing, ownership and command identity, automatic Cascade mode, player-wide restrictions and costs, all four pages and no loop after page 4, original/copy negation and copy-independent progression, Spellshroud at announcement and gained in response, and unpreventable damage with zero removed counters. The eight isolated page tests continue to cover opponent/card-only restrictions and expiry, recovery timing/negation, banishment replacement, and destruction-prevention decisions across restoration. The final card/compiler/manifest run passes **186 tests** (`mastery-activation-card-final.log`).

Full engine validation passes **1,018 tests with three existing skips** (`mastery-activation-engine-full.log`); this run included ten card-specific tests before they moved to the card package, whose final focused run also includes the two added cases. The full adapter run passes its existing **107 tests**; its new test initially failed on an ambiguous fixture reference, then passes after specifying the field zone (`mastery-activation-adapter-full.log`, `mastery-activation-adapter-test.log`). That test submits the free mastery action, restores a snapshot, rejects underpayment without mutation, and submits page 2 with a target and a selected four-card payment. Engine/card/adapter types and the engine build pass.

This closes the Divine Comedy and Spellshroud rules audit units. It does not close complete player declaration discovery, full catalog coverage, or hosted match continuity.

Two consecutive regenerations reproduce `a5de5ae88ef19c364c8d67a7f583859a3d19d5948c1941c69cabc6ba0051a6cf` (`mastery-activation-generation-verify.log`). The updated original probe discovers the native ability and executes it successfully, while rejecting a false champion source (`remaining-rules-after-mastery-activation.json`). The refreshed rules gate reports **304 implemented / one partial**, with no stale or missing units (`mastery-activation-rules-audit.log`). Card coverage now records **3,208 / 4,544 abilities**, leaving **1,336** untested and seven uncovered ability-free cards (`mastery-activation-coverage-gate.log`).


Checkpoint: `October 2026 Link Shield resolution choices`.

Resolution choices immediately followed by sacrificing that binding now carry a native `sacrificeGroup` constraint. Direct instructions, a leading sequence instruction and an attempt wrapper share this treatment. The current catalog inventory finds 25 choose-then-sacrifice clauses and all use these shapes (`output/grand-archive-readiness/link-shield-choice-inventory.json`). This is a source-shape inventory, not proof of all 25 cards' behavior; ten lack sibling behavior suites.

Declaration validation rejects the protected pair in either order before committing the answer. Pending choices retain the constraint and an achievable count through JSON snapshots. Mandatory shortfall uses the largest compatible group rather than raw candidate count; a lone protected pair therefore asks the player to choose one member. Optional clauses must still satisfy their full original requirement under Playing Cards — Resolution 6, and cannot accept two dependent objects as a two-object optional sacrifice. Forced all-object instructions are not converted into elective sacrifice groups.

Capacity is computed from the Link graph without enumerating every subset. Each object has one outgoing host edge, so conflict components are trees or a single cycle with attached trees. Tests compare chains, stars, odd/even cycles, mixed components and 50 deterministic generated graphs against exhaustive subsets of six objects. Public-action tests cover original/restored rejection and completion, direct/sequence/attempt forms, mandatory shortfall, optional decline, and optional all-or-nothing boundaries. Adapter tests verify displayed cardinalities, restored submission, invalid/foreign/stale answers and final zones. The original probe now rejects both orders (`link-shield-selection-after.json`).

The damage-removal wording remains unresolved, so Link Shield remains partial. No hosted acceptance or full-catalog coverage is inferred from these engine and adapter tests.

Validation for this checkpoint: 1,174 engine tests pass with three existing skips; 169 adapter tests and 135 tests across 15 existing affected catalog suites pass. Engine/cards/adapter/new-test types and the engine build pass. Logs are retained under `output/grand-archive-readiness/link-shield-selection-*.log`.


Checkpoint: `October 2026 printed sacrifice payments`.

Official Index API snapshots for Shardforged Blade and Mantle of the Abyss confirm that their first abilities describe payments, not resolution instructions (`output/grand-archive-readiness/sacrifice-payment-sources.json`). Following Card Activation rules 1.3, 1.6, 1.8 and 1.9, Costs and Memory rule 2, and Static Abilities rule 4, the compiler now emits a source-specific memory contribution for Shardforged and an Alice-gated material-deck activation permission with a sacrifice cost for Mantle. Shardforged's contribution applies to its own payment from hand as well as materialization; it cannot pay for another card. The Mantle sacrifice does not apply to ordinary materialization.

Thirteen public-action card tests cover preview discovery, eligible payment identities, pre-resolution payment, ordinary payment without extra prompts, invalid declarations without mutation and snapshot restoration. Five original cases failed before repair. Final compiler/catalog validation passes 241 tests across 11 files; affected engine tests pass 49 across six files; card types pass. Regeneration is reproducible (`sacrifice-payment-generation-verify.log`). The two first-ability coverage markers bring full catalog coverage to 3,232/4,544; their second abilities remain untested. Full catalog and rules completion remain red: 1,312 untested abilities and one partial Link Shield unit. These compiler repairs reduce the genuine resolution choose/sacrifice inventory from 25 to 23 clauses, all recognized by the Link Shield constraint attachment. They do not settle the official damage-removal wording or prove hosted flows.

## Resolution mode sequencing — 15 October 2026

Checkpoint: `resolution-modes-after-discard`.

Punishing Cartridge's explicit instruction discards first, then chooses as many options as cards discarded. Its generated definition previously tried reading the discard binding while declaring an attack, before that binding existed. The compiler now emits `select-modes` with `declared: "resolution"`, and the engine suspends on a normal option choice after the discard. Ordinary modes retain announcement timing. Selected instructions execute in printed order, including repeated options where expressly permitted; zero options require no prompt. A stale handwritten override was removed so the printed unloaded-Gun restriction is compiled as well.

Rules basis: [Player Action Legality 2](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/player-action-legality), [Resolution 2](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution), [Triggered Abilities 4.1 and 5.1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities), and [Punishing Cartridge](https://index.gatcg.com/card/punishing-cartridge). The printed sequencing is the exception; generic modal triggers are not moved to resolution.

Evidence: `src/commands/resolution-mode-order.test.ts`, `../cards/src/cards/MRC/items/punishing-cartridge.test.ts`, and the adapter's `src/resolution-modes.test.ts`. These cover declaration rejection, zero/one/two choices, printed order, restored pending decisions, proper sacrifice chooser, native option counts, printed labels, authenticated submission and retries. This proves same-program restoration, not cross-version match continuity or hosted acceptance.


### Conditional modal follow-ups — 16 October 2026

The modal dependency inventory walks both faces and finds 39 modal nodes. Hidden Secrets' printed “choose up to two” had been compiled as exactly two; its conditional count now preserves zero, one, or two choices when its controller controls a domain, and exactly one otherwise. Dong Zhou, False Liege's non-reflexive optional rest follow-up now requests two modes only after resting succeeds. The old sibling test asserted resting without proving the rewards and therefore did not detect the omitted modes.

Rules basis: [Playing Cards — Resolution, General Rules 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) requires printed sequence and complete optional performance; [Triggered Abilities, General Rules 5.1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities) retains ordinary mode announcement. A “When you do” reflexive consequence still announces its modes as its own trigger. The new compiler conversion only admits pure resolution modes; it rejects embedded announcement targets, variables, conditions, randomness or historical mode tracking rather than dropping those declarations. Printed card sources and hashes are retained in `output/grand-archive-readiness/modal-sources.json`.

Eight Dong Zhou cases prove all mode pairs, damage to other allies, one-use Empower, Vigor at the end step and expiry, class gating, decline, failed rest after an opposing response, invalid answers and JSON restoration. Seventeen Hidden Secrets cases prove the count and domain-controller boundaries, optional and opposing ally targeting, memory draw, Stealth expiry, illegal inputs, empty-deck loss and restoration. The first damage assertion mistakenly read permanent damage counters; the corrected test uses the public marked-damage query for allies. No engine damage defect was found. Shared modal/compiler validation passes 544 tests across 35 files; card types pass. This supplies local catalog evidence, not browser or hosted acceptance.


### Dante upkeep alternatives — 16 October 2026

Dante, Hematic Overdrive's granted end-phase upkeep used announcement modes for its sacrifice-or-banish alternatives. That exposed `announce-triggered-ability` before the payment resolved. The compiler now marks this internal alternative group as a resolution choice: the player may pay using the cards available when upkeep resolves, or do neither and destroy Dante. Ordinary printed modal declarations remain unchanged. Rules basis: [Playing Cards — Resolution, General Rules 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) and the [official Dante card](https://api.gatcg.com/cards/dante-hematic-overdrive); the API snapshot and provenance are retained in `output/grand-archive-readiness/dante-sources.json`.

The card suite now has 24 public-action cases: three existing Lineage cases, fifteen upkeep/mastery cases and six recovery cases. It proves paying from field, hand and memory; declining with or without available fuel; failed alternatives causing destruction; identity, count and actor rejection; restored continuations; an opposing response destroying the sacrificial object followed by hand banishment; repeat upkeep on controller turns only; and actual activation of the entry-granted Divine Comedy mastery. Recovery tests prove zero/one/two damaging spells, seven-point recovery capped at current damage, both players' end phases and no reuse of earlier-turn damage history across restoration. Generated Dante retains the printed text and gains only the resolution timing discriminator. Card/mastery/compiler validation passes 217 tests across four files, and card types pass. This adds two behavior coverage markers; it does not settle Link Shield or supply hosted acceptance.


### Royal Line Defense and Vascular Collapse — 16 October 2026

Royal Line Defense's exact compiler branch incorrectly restricted its attacking-Chessman condition to the controller's allies. The printed [official card](https://api.gatcg.com/cards/royal-line-defense) has no ownership qualification. The collection now includes each player; `royal-line-before-confirmed.log` retains the opposing-attacker damage reproduction, with own-attacker, non-Chessman and no-combat controls. The initial zero-power Pawn fixture could not attack and was replaced by the printed Golden Knight before establishing the defect.

Seventeen card cases now cover the attacking condition, both controllers' Chessmen, +3 life and expiry, Alice/Command ownership and current-turn discount, invalid payment and targets, activated-ability exclusion, restoration and combat-ending responses. [Ending Phases, General Rules 1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-ending-phases) banishes pending stack cards when an effect ends combat, so the Glacial Guidance case expects neither the negate nor the underlying spell to resolve; the original test assumption that the underlying spell would resolve was corrected.

Vascular Collapse adds 26 cases for modes at levels 0/8/9/14/15, effective level from Elysian Aura, required target counts and uniqueness, invalid champion/Spellshroud targets, non-targeted destruction of protected objects, both players' field cleanup, restoration and atomic failures. The two-object mode fizzles completely if one required target leaves in response, following [Resolution, Checking Resolution 1.4–1.4.1.1](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution). Spellshroud applies regardless of controller (Keywords and Abilities, Spellshroud 1), while the non-targeted all-object mode still destroys those objects. No Vascular Collapse or engine change was necessary. The compiler/card run passes 217 tests across three files and card types pass. Official card snapshots and provenance are in `output/grand-archive-readiness/royal-vascular-sources.json`.


### Heirloom modal resolution — 16 October 2026

Heirloom of Materia's damage-removal mode contained an unused derived `X` declaration that read `removed-damage-count` before its `bind-value` effect ran. Public activation succeeded, but passing to resolve it threw an unimplemented numeric-binding error even with zero damage. The compiler now omits that eager variable; the resolution binding still captures the current damage count and supplies both the removal and the delayed return. The generated definition is rebuilt from the compiler. Five failing damage cases are retained in `output/grand-archive-readiness/heirloom-materia-initial.log`.

Rules basis: [official Materia text](https://api.gatcg.com/cards/heirloom-of-materia), [Triggered Abilities, General Rules 6–9](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities), and [Game Terms, Sacrifice 2–2.3](https://rules.gatcg.com/glossary/game-terms). The 15-case card suite includes the two existing draw tests and 13 new modal cases. It proves zero/one/three damage counters, damage added in response, preservation of the captured count despite later damage, next-controller-turn timing from either player's turn, one-shot delayed return, invalid targets/modes, opponent-chosen sacrifices across zero through five mixed token objects, response-time token counts, ownership/count validation, and JSON continuation. When one token remains, the current generic choice engine requests an explicit empty selection; the suite proves that empty answer completes the effect and rejects sacrificing the token. That prompt is not treated as a rules failure.

Heirloom of Libra's 13-case suite includes its two existing draw cases and 11 new modal cases. It proves negative levels, stacking, actual spell-damage calculation including an already pending spell, opponent-only Glimpse prohibition, response order, turn expiry, invalid declarations, and saved continuation. [Game Terms, LV 1–3, Glimpse 1–2, and Modes 1.1](https://rules.gatcg.com/glossary/game-terms) supply the rules constraints; no Libra implementation change was needed. Official snapshots and hashes are in `output/grand-archive-readiness/heirloom-sources.json`. Compiler/card validation passes 203 tests across three files, types pass, and generated output is reproducible. These are local engine/card checks and do not establish hosted acceptance.


### Decree modal selections — 16 October 2026

Topsy Decree's graveyard mode used an outer choice followed by a banish operation containing the same resolution selection. Because the banish operation performs its own selection, one answer left the selected cards in place and opened a second prompt. The exact compiler branch now emits only the selection-bearing banish operation, retaining the controller chooser, up-to-two bound, uniqueness, each-player graveyard candidates and single-zone-owner restriction. Generated Topsy Decree is rebuilt; the engine is unchanged. Nine failing public-action cases are retained in `output/grand-archive-readiness/topsy-initial.log`. The full-catalog scan for an immediate choose wrapping banish/discard/mill with the same selection ID found only this card before repair and none afterward; it does not prove other selection shapes correct.

Rules basis: the [official Topsy Decree text](https://api.gatcg.com/cards/topsy-decree) specifies one graveyard selection; [Playing Cards — Resolution, General Rule 2](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) requires printed-order resolution. The 29-case suite proves one answer completes the chosen banishment, zero/one/two cards from either player's single graveyard, rejection of mixed graveyards, opponent-owned discard choices from hand or memory, no reveal of remaining private cards, empty zones, exact Imbue mode counts, Spellshroud and expiry, response-time card movement, invalid actors/identities/counts, stale submissions and saved continuations. Selecting modes in either announcement order still discards first, so the just-discarded card is immediately available for the banishment mode.

Verdigris Decree's 35 cases cover every one/two-mode group, both target owners, zero targets, payment-based Imbue, actual power/combat and turn expiration, suppression and its delayed return, token/non-token Phantasia destruction, illegal target types/zones and Spellshroud, response-time optional-target loss and restoration. [Checking Resolution 1.3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) lets other modes resolve when an optional target becomes invalid; [Suppress 1–2](https://rules.gatcg.com/glossary/game-terms) supplies the delayed-return constraints. No Verdigris implementation change was needed. The initial invalid slow-card response was corrected in the fixture, not treated as an engine defect.

Compiler/card validation passes 240 tests across three files, followed by all 29 Topsy cases after strengthening wrong-actor answers to otherwise-valid selections. Card types pass and generation is reproducible. Official snapshots and hashes are in `output/grand-archive-readiness/verdigris-topsy-sources.json`. These are local card/compiler checks; no hosted acceptance or remaining rules-gap closure is claimed.


### Cerulean attack-only reduction — 16 October 2026

Cerulean Decree's second mode reduced the target unit's power, while its printed text reduces that unit's attacks. Eight failing public-action cases showed reduced ally power/retaliation and no reduction to a champion's weapon attack. An early generic multi-target stat branch consumed “Up to one target unit’s attacks…” before the targeted attack branch. The compiler now excludes attack descriptions from that stat branch and supports the optional target in the attack branch. The generated effect uses `attacks-by` and a dynamic affected set, retaining the optional single unit target and turn duration. Only Cerulean's generated definition changes; the shared engine is unchanged.

Rules basis: the [official Cerulean Decree text](https://api.gatcg.com/cards/cerulean-decree), [Attacking and the Combat Phase, General Rule 5.3](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attacking-and-the-combat-phase), and [Retaliation Step, General Rule 3.1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-retaliation-step). Attack modifiers contribute to the attack calculation; retaliation uses the retaliating unit's power. The corrected cases preserve the unit's power and retaliation while applying the reduction to current/later attacks and champion weapon attacks, with expiry at turn end.

The 40-case card suite also proves controller-owned exact payment-or-negate choices, insufficient resources and decline, all mode groups/omitted targets, memory draw, Imbue boundaries, target restrictions, invalid actors/payments and stale answers, response-time target departure and JSON continuation. Broad validation recorded 263 passes plus one new fixture failure: an Attack activation omitted its attacker. After providing the attacking champion, all 40 card cases pass. The other 224 compiler and existing attack-reduction cases had already passed, covering 264 scoped cases across the runs. Card types pass and generation is reproducible. Evidence is retained in `output/grand-archive-readiness/cerulean-{initial,final,card-final,types-final,generation-verify}.log`, with official provenance in `cerulean-sources.json`. No hosted or cross-version acceptance is implied.


### Banishment performer and Fatestone ownership — 16 October 2026

The [official Fabled Azurite Fatestone ruling](https://api.gatcg.com/cards/fabled-azurite-fatestone) explicitly excludes an opponent's Chilling Touch from its quest trigger. The former compiler encoded the affected zone owner as the banishing player in eight imperative effects, while the Fatestone's trigger checked the actor but omitted the owner of “your memory.” Consequently, the targeted player incorrectly gained a quest counter. The corrected compiler keeps effect performer, chooser and candidate-zone owner distinct; the trigger additionally requires a card owned by its controller. “A player … their” trigger wording binds ownership to the event actor. The shared engine already records the explicit operation player and needs no change.

Corrected imperative effects: Chilling Touch, Mind Freeze, Forgetful Concoction, Liquid Amnesia, Merlin, Brilliant Vestige, Tristan, Shadowreaver, Devised Conspiracy and Sasha, Purifying Acolyte. A control verifies that Freezing Round's explicitly instructed hit player remains the banishing actor. Official snapshots and provenance are in `output/grand-archive-readiness/fabled-banish-actor-sources.json`. The eight cards' printed imperative wording and [Game Terms — Banish / Control and Ownership](https://rules.gatcg.com/glossary/game-terms) distinguish the operation from the card's owner and destination. The inventory records 30 non-controller selection-bearing banishments before repair and 22 afterward; it is a bounded inspection aid, not proof that every remaining attribution is correct.

The final scoped run passes 347 tests in 11 files, including nine new compiler regressions, actor checks through public actions for seven corrected effects, the inverse Freezing Round control, and 31 Fatestone/Seiryuu cases. Merlin's actor fix is covered at compiler level; its full behavior is not certified. Seiryuu tests cover generated-card permission lasting while banished, remaining payment/timing restrictions, source departure, leaving and returning to banishment, current banishment count at Empower resolution, response Spells, one-use/turn expiration and restored continuations. Front-face cases cover optional random banishment, draw, actor/zone/name/turn boundaries and deterministic restoration. The [double-faced-card rules](https://rules.gatcg.com/general-rules/general-rules-card-characteristics/double-faced-cards) and the official card ruling require the sacrificed transformed Regalia to revert and enter banishment.

Six failures against the old generated definitions are retained in `banish-actor-before.log`; final results are in `fabled-final.log`. Card types pass (`fabled-types-checked.log`), generation is reproducible (`fabled-generation-verify.log`), and coverage freshness passes. Three new Fatestone markers bring coverage to 3,266/4,544; 1,278 abilities remain untested. Link Shield remains partial, and neither full-catalog completion nor hosted/cross-version acceptance is claimed.


### Conditional player-reference binding — 16 October 2026

Ma Chao, Lupine Huntress's entry trigger declared an opponent correctly, but the four-card replacement instruction used an unavailable `event-actor` instead of that player target. Performer, chooser and candidate graveyard all used the wrong reference, so the supported branch failed with `player binding eventActor`. Seventeen public-action cases reproduce this; a separate eighteenth initial failure was a test fixture looking for a card in a hand emptied by response payment. The compiler's conditional-instead branch now binds immediate player instructions to a unique preceding player target when the replacement begins with the corresponding player pronoun. It leaves new triggered/delayed ability scopes untouched. The parser also accepts “they banish” alongside singular “banishes.” No shared engine change is required; only Ma Chao's generated definition changes.

The [official card text](https://api.gatcg.com/cards/ma-chao-lupine-huntress) retains the same targeted opponent in both branches. [Resolution, General Rules 3–4](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) resolves instructions from the controller's perspective and references other specified players through declarations. [Triggered Abilities 4–5](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities) supplies the entry-trigger and resolution-time condition context. [Class Bonus 1 and Vigor 1](https://rules.gatcg.com/glossary/keywords-and-abilities) determine its separate class/level-restricted power and wake-up behavior.

The 51-case card suite covers both controllers, Animal/Beast/unrelated/opposing support, zero/one/three/six-card graveyards, mandatory shortfall, opposing chooser and event actor, invalid targets/selections/actors and stale submissions, responses removing the supporting Animal or source, restoration before and during the choice, and class/level restrictions through actual damage and end-step wake-up. All 294 tests across five scoped compiler/card files pass, as do card types. Nine compiler cases pass after the final type narrowing; generation is reproducible. The direct-player-target/event-actor catalog scan is empty after repair, but does not certify nested-mode or other reference forms. Evidence: `output/grand-archive-readiness/ma-chao-{before,final,types-final,generation-verify-checked}.log`, `ma-chao-sources.json`, and `target-player-reference-{before,after}.json`.

Two new markers bring the catalog to 3,268/4,544 abilities covered, with 1,276 untested. Link Shield remains partial and the full-catalog and rules-completion gates remain red. Local compiler/card checks do not prove hosted or cross-version acceptance.


### Powercell costs and Engineered Slime source boundary — 16 October 2026

Powercell now has nine public-action cases covering both players, friendly/opposing Automaton targets, reserve/REST/sacrifice payment before resolution, invalid declaration and ownership rejection without mutation, consumed-source reuse, target removal in response, stacked temporary bonuses, actual damage, turn expiration and JSON restoration. Charged Directive supplies a rested token through normal activation/combat; Powercell rejects REST payment until that token wakes. The implementation already passes these cases. Rules basis: [Activated Abilities 1–6](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities), [Continuous Effects, General Rule 2 and Instanced Effects 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects), and [Rest 5 / Sacrifice 2–4](https://rules.gatcg.com/glossary/game-terms).

Engineered Slime has 22 passing cases (including its existing two Pride cases), covering mode announcement and ownership, subtype/class/controller/zone boundaries, buff accumulation and actual power/life, Spellshroud timing and duration, non-Spell targeting and saved continuations. Its second ability remains without a full marker: the engine applies the buff counter to the immediately departed graveyard card, but not after a further move to banishment. Official [Ability Tracking 3–3.1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-ability-tracking) describes immediate source tracking in the Intent/On Death context; its applicability here remains unresolved. The API and MRC release notes provide only a Powercell-subtype clarification. The existing Gray Lupindroid review now records this second reproduction and the acceptance criteria. Do not treat either observed counter result as a confirmed engine defect.

All 35 tests across Powercell, Engineered Slime and Charged Directive pass; card types and coverage freshness pass. Evidence: `output/grand-archive-readiness/powercell-slime-final.log`, `powercell-types-final.log`, `powercell-slime-sources.json`, `engineered-slime-source-probe.{mjs,json}`, and `gray-lupindroid-source-counter-review.md`. Initial Slime attack failures were a below-Pride fixture; an initial Powercell type failure was an unreachable test-only decision branch. Both were corrected. No production code changed. Powercell's marker brings coverage to 3,269/4,544 with 1,275 untested; the full-catalog gate remains red. Rules completion remains 304 implemented / one partial Link Shield unit with no stale or pending units. Hosted and cross-version acceptance remain unproven.


### Material-deck activation permissions — 16 October 2026

Mercenary's Blade and Varuckan Soulknife had been compiled as card-resolution effects, losing their material-deck activation permissions. Mercenary's Blade additionally invented a champion target; Varuckan selected cards from the material deck instead of the printed graveyard. The compiler now produces static permissions with costs paid during activation: one preparation counter from the controller's champion, or three Fire cards from the controller's graveyard. Class and element restrictions remain attached. The generic graveyard permission parser only waives the printed cost when the text explicitly says so, and records its functional zone. Gaia's Blessing is the existing waiver control; Mantle is the existing sacrifice-permission control. No shared runtime change was needed.

The rules basis is [Card Activation 1.3, 1.6, 1.8 and 1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation): payment and legality belong to activation, including memory-cost cards activated by permission. Ordinary materialization does not invoke these activation-only costs. [Class Bonus and Element Bonus](https://rules.gatcg.com/glossary/keywords-and-abilities) restrict the permissions. Official API snapshots and Varuckan's separate On Kill erratum are retained with hashes in `output/grand-archive-readiness/material-deck-permissions-sources.json`.

Eight original failures are reproduced (two compiler, six card cases); after repair 230 tests across five files pass. Sixteen new card cases exercise discovery, native previews, paid/ordinary paths, restrictions and atomic rejection, both controllers and JSON continuation. Two adapter cases exercise restored previews and authenticated submissions, including all 15 Fire graveyard candidates and stale/wrong-actor/replay rejection. Initial adapter failures were corrected fixture assumptions, not engine defects. Card, adapter and focused adapter-test types pass. Generation reproduces `39605dd9a712a9ed2cb04fe05a36e24a3095e8f81b0eb4d026bc85773af76726`. Evidence is in `material-deck-permissions-{before,cards,types,adapter-final,adapter-test-types,generation-verify}.log`.

Two permission markers raise coverage to 3,271/4,544; 1,273 remain untested. Varuckan's On Kill remains unmarked. The inventory now classifies all eight exact permission paragraphs as static, but this is not full behavior certification for all eight. Shuang Ji of Sacrifice's ongoing power paragraph remains a suspicious resolution classification for follow-up. Rules completion remains 304 implemented / one partial Link Shield unit. No browser, hosted or cross-version acceptance is claimed.


### Leading scaled static clauses — 16 October 2026

Shuang Ji of Sacrifice's first ability was compiled as a repeated card-resolution effect. Ordinary materialization therefore left its power unchanged when champion damage crossed five and ten. A complete source-stat sentence beginning with “For every …” now uses the existing dynamic static-stat grammar, just like its trailing-phrase equivalent. The fix retains class restriction, floor division, field-scoped duration and continuous evaluation. It does not reclassify timed instructions or triggered effects. Only Shuang Ji's generated definition changes; no runtime change was required.

[Static Abilities 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-static-abilities) require continuous application; [Continuous Effects, Static Effects 1 and Layers 2](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects) provide the stat-modifier context. The official card API has no additional ruling in the retained snapshot; printed text and hashes are in `output/grand-archive-readiness/shuang-ji-sources.json`.

The corrected baseline has five failures: one compiler case and four wrong power outcomes. Initial test-only errors were a synthetic source-name mismatch and trying to respond with slow Meltdown; the final response uses Crimson Rupture. All 216 compiler/card tests pass, including 14 card cases and four compiler regressions/controls. Card cases verify both controllers and class states, every damage count from zero through ten, recovery across thresholds, actual attacks and durability, persistence across turns, both entry choices, chooser/stale rejection, unpreventable damage leaving a shield unconsumed, source departure and JSON continuation. Card types pass; generation reproduces `b1ba14778eae3dc58dab01f312aa3bbac30fec3f9cecfa5e344a7ece8a76dac3`. Evidence: `shuang-ji-{before-corrected,final,types,generation-verify}.log`.

Both abilities now have markers: coverage is 3,273/4,544, with 1,271 untested across 1,018 cards. Coverage freshness passes; full-catalog and rules-completion gates remain red. Rules audit remains 304 implemented / one partial Link Shield unit. The printed-memory resolution/modifier inventory is now empty, but other native declarations and payment continuations remain uncertified. No hosted or cross-version acceptance is claimed.


### Preparation-paid memory activation quantities — 16 October 2026

Stifling Trap's first paragraph was a resolution-time optional counter effect with an invented champion target, because the compiler's memory-permission grammar only matched “a preparation counter.” It now parses the quantity and plural form, retaining the class restriction, opposing-turn condition and memory-only scope. Payment replaces the reserve cost and removes exactly two preparation counters from the controller's champion before activation. Normal hand activation remains a two-reserve payment. Collapsing Trap and Scorching Trap keep their one-counter behavior. Only Stifling Trap's generated definition changes; the runtime and adapter production code are unchanged.

[Card Activation 1.3, 1.5–1.6 and 1.8–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation) supplies declaration, legality and payment order. [Triggered Abilities 4 and 10–11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities) supplies the independently pending entry-trigger context. Official text/provenance is retained in `output/grand-archive-readiness/stifling-trap-sources.json`.

The baseline reproduces two compiler and six memory-activation failures. Four other baseline hand cases used the repaired target schema against the old namespaced ally target and are not independent runtime-defect evidence. All 243 compiler/card tests pass after repair, including 22 Stifling cases and the two earlier traps. Tests verify both controllers, class/turn/counter thresholds, payment timing and ordinary reserve payment, atomic invalid declarations, friendly targets, restored continuations, two entry triggers negated on a surviving Winbless Lookout, negation after lethal damage to Clumsy Apprentice, and preservation of another ally's pending entry trigger. A separate adapter test verifies restored native targeting, authenticated execution without reserve payment and wrong-actor/stale/replay rejection. Card and adapter-test types pass. Evidence: `stifling-trap-{before,final,types-final,adapter,adapter-types}.log`.

Generation reproduces `28786979461225082e4bd64900cd4b68bc18b58d8b4da0ce02ff40a399c00282`. The three exact preparation-paid memory clauses are static in the refreshed bounded inventory. Both Stifling abilities now have behavior markers, bringing coverage to 3,275/4,544 with 1,269 untested across 1,017 cards. Coverage freshness passes, while full-catalog and rules-completion gates remain red (304 implemented / one partial Link Shield unit, no stale/pending units). No browser, hosted or cross-version acceptance is claimed.


### Phantasia wielding and material-deck permissions — 16 October 2026

Shadow's Claw's permission used a `PHANTASIA` subtype filter, contrary to the actual card type of Maiden of Shimmering Air and other real Phantasia allies. The prior engine fixture invented that subtype. The compiler now requires both Ally and Phantasia types, and the engine control uses the real Maiden. The durability sentence is a triggered ability under [Triggered Abilities 1–2 and 10](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities); it now enters the Effects Stack after a qualifying wield instead of adding the counter during the declaration. Tests prove the pre-resolution counter count, response/negation, repeated attacks and damage-step consumption. [Phantasia 1](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-phantasia), [Attack Declaration, Declaring an Attack 2](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attack-declaration), and the official card's August 2026 wield erratum supply the type and action context.

The same erroneous subtype filter in Tristan, Ascendant Shadow's granted attack chain is repaired with compiler regression coverage only. Its full ability marker remains withheld. A recursive catalog scan finds 49 Phantasia type filters and zero Phantasia subtype filters; that bounded audit does not certify all card effects. Official snapshots/errata and provenance: `output/grand-archive-readiness/activation-permissions-sources.json`.

Framework Sidearm pays three reserve before activation from the material deck and requires Class Bonus; ordinary zero-memory materialization does not invoke that cost. Shadow's Claw requires four preparation counters but does not spend them. Lost Providence's special activation enters ephemeral and rested; ordinary materialization enters rested without ephemeral. Its later ability pays REST and banishment before drawing. Tests also exercise competing Regalia and ephemeral replacement choices when it is destroyed. Rules basis: [Card Activation 1.2–1.3, 1.6, 1.8–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation), [Materialization 3.3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization), [Hindered 1](https://rules.gatcg.com/glossary/keywords-and-abilities#hindered), [Ephemeral 1](https://rules.gatcg.com/glossary/game-terms#ephemeral), and [Regalia 4](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-supertypes#regalia).

Validation: 250 compiler/card cases across five files and nine weapon-participation engine cases pass; card and engine types pass. The three reviewed card suites contain 40 cases, including existing keyword/Gun controls; the compiler has 207 cases and Tristan's existing lineage suite contributes three. Initial card-ref/state-field/replacement-choice test errors are preserved separately and are not runtime-defect evidence. Logs: `activation-permissions-{final,engine-final,types-final,engine-types}.log`; the confirmed initial selector failures are in `shadows-claw-before.log` and `phantasia-companion-before.log`. No shared engine production change was required.

Generation reproduces `9f8a87c3207c4faab3c5ef5201c0b2a07aa841837e72eb9927991bae7de08ffd`, changing only the two Phantasia-related definitions. Coverage is 3,280/4,544, with 1,264 untested across 1,014 cards and all 14 ability-free cards covered. Freshness passes; the full-catalog gate and rules-completion gate remain red. Rules status is 304 implemented / one partial Link Shield unit, with no stale/pending units. This checkpoint provides local engine, card and native-preview evidence, not new adapter, browser, hosted or cross-version acceptance.


### Departing damage sources and controller information — 16 October 2026

Capacitance X Psycho's non-combat prohibition and Varuck, Smoldering Spire's Fire-source prohibition incorrectly restricted the damage source to the field or Effects Stack. Neither printed clause imposes that restriction. The compiler now leaves the collection's zone unset, preserving its controller and element predicates. Real Bottled Forgelight and Poisoned Dagger activations reproduce the failure after their sacrifice/banish payments. Only those two generated definitions change; a bounded catalog traversal finds no other collection-based prevention prohibitions.

A second defect affected a controlled Manic Zealot's On Death damage. Its trigger controller was correct, but prevention checked the card's new graveyard controller. Under [Damage 10.3](https://rules.gatcg.com/game-mechanics/game-mechanics-damage), the object owning the ability is the damage source. [Resolving Triggered and Activated Abilities 1.2–1.2.1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-resolving-triggered-and-activated-abilities) and [Card and Object Information, Last Known Information 1–1.2](https://rules.gatcg.com/game-mechanics/game-mechanics-card-and-object-information) supply the tracked source information after departure. Effect damage now carries that source snapshot through replacement admission and event commitment. Rules are still collected from the actual current state, so removing Capacitance before the trigger resolves stops its prohibition. [Damage Prevention 4, 5.1 and 7](https://rules.gatcg.com/game-mechanics/game-mechanics-damage-prevention) supplies the damage-kind and unpreventable-shield expectations.

All 266 compiler/card cases pass (209 compiler, 41 Capacitance and 16 Varuck). Cases include both player orientations, source zones/control/elements, five/six/seven-Arcane activation thresholds, native memory confirmation and restored payment, materialization versus activation, awake/rested amplification, turn and lineage restrictions, combat/opponent controls, pending On Death triggers, removal responses and restored continuations. The baseline stolen-source probe fails both player orientations; the repaired probe verifies matching original/restored serialization. Source snapshots and provenance are in `output/grand-archive-readiness/capacitance-sources.json`.

The focused engine replacement/source-identity suites pass 59 tests. The full engine run passes 1,179 tests and skips three; its one failure is an older Tristan effect-attack fixture using the invented Phantasia subtype. Both cases in that file pass after replacing the fake ally with real Maiden of Shimmering Air. This does not certify Tristan's full activated ability. Card and engine types pass. Evidence: `capacitance-{after,engine-regressions,engine-full,effect-attack-control,cards-types,engine-types-final}.log`. Fixture errors are retained separately and are not independent production defects.

Coverage is now 3,283/4,544, with 1,261 untested across 1,013 cards and all 14 ability-free cards covered. Coverage freshness passes; full-catalog and rules-completion gates remain red. Rules status remains 304 implemented / one partial Link Shield unit, with no stale/pending units. No new adapter, browser, hosted or cross-version acceptance is claimed.

Generated output reproduces `cb8229d0b5a96f74a903f8a2bc2ca3d097a5208f34a021e88fbf73407ea691c6` (`capacitance-generation-verify.log`), with only Capacitance and Varuck changing among generated definitions.


### Scepter animation and Frost Shard activation permissions — 16 October 2026

Scepter of Awakening's official March 2025 ruling treats a Phantasia without a reserve cost as having zero for its granted base power and life. The compiler omitted the existing missing-value policy, causing resolution to throw `missing reserve-cost`. It now emits `missing: "zero"` for both stat amounts. Two public-action cases and a compiler regression reproduce the failure. The no-cost target is explicitly synthetic; a current catalog scan finds no printed Phantasia with that cost kind. Real zero-, two- and three-cost Phantasias are separate controls. Only Scepter's generated definition changes; no shared engine production code changes.

Scepter's 21 tests verify three/four/five-Phantasia thresholds (including a real token), Diao Chan, ordinary materialization, native activation origins and previews, zero memory, reserve/REST payment, ownership/target legality, stat/type duration, accumulated buff counters, existing Phantasia allies, combat and source destruction responses. Frost Shard's 28 tests include 14 earlier damage cases plus 14 permission cases using real Spirit, Rai and Silvie cards. They verify actual level-up, an already-leveled control, class and Water requirements, expiration across turns, hand-to-graveyard reuse, payment, native preview and restored continuations. Official snapshots/rulings and hashes: `output/grand-archive-readiness/frost-scepter-sources.json`.

The initial Frost negation expectation was incorrect, not an engine defect. [Card Types—Action 5–5.1](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-action), [Game Terms—Fizzle 1.1 and Negate 1.1–1.2](https://rules.gatcg.com/glossary/game-terms.md) preserve the distinction between a card's destination and its activation's effects. The corrected test verifies banishment without damage after Surging Obstruction negates the activation, including restoration at the pending payment decision. The initial ambiguous Scepter fixture reference is also excluded from defect counts.

Rules basis for declaration/payment/permission: [Card Activation 1.2, 1.5–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation), [Materialization 3.1–3.3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization), and the official Index rulings. All 271 cases across the compiler, both reviewed cards and two existing Scepter consumer suites pass; card types pass. Logs: `frost-scepter-{after,types}.log`; confirmed baseline: `scepter-confirmed-before.log`. Generated output reproduces `a3f03356865075e4943e57f6e2ce1b8dc85a1e9efaaff99dee722152a2988c63`.

Coverage is 3,286/4,544, with 1,258 untested across 1,011 cards and all 14 ability-free cards covered. Freshness passes; full-catalog and rules-completion gates remain red. Rules status remains 304 implemented / one partial Link Shield unit, with no stale/pending units. No new adapter, browser, hosted or cross-version acceptance is claimed.


### Shifting Currents reflexive triggers and preserved action destinations — 16 October 2026

Bagua of Vital Demise, a reserve-cost Action, was incorrectly banished after being activated from the material deck. The test reaches that zone through Bagua's own East-facing preservation, then changes to West and pays its two-reserve activation cost. The default destination for both normal completion and orphaned stack-card cleanup now depends on printed memory cost/Regalia characteristics rather than the origin zone or payment type. [Action 5–5.1](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-action) and [Game Terms, Fizzle 1.1 and Negate 1.1](https://rules.gatcg.com/glossary/game-terms.md) distinguish the reserve-cost action's graveyard destination from a memory-cost or Regalia card's destination. East's explicit preservation still overrides it.

Usurp the Winds and Solar Providence were executing their “When you change…” consequences inside the original activation. Solar also declared a champion target before it was known whether the South-to-North transition would occur. Under [Game Terms, Reflexive Trigger 1–2](https://rules.gatcg.com/glossary/game-terms.md), the follow-up belongs to a separate trigger after the original effect finishes. The compiler now creates that trigger only for the qualifying transition. `create-reflexive-trigger` accepts optional target declarations, which are forwarded to the existing triggered-ability announcement procedure. Solar consequently has no activation-time damage target; the player chooses it when the reflexive trigger is announced. Only Solar and Usurp generated definitions change.

Public-action baseline evidence: two wrong-destination cases in `bagua-directions-second.log` and six timing/target failures in `currents-reflexive-before.log`. The first Bagua fixture lost its element-enabling ability and assumed unsupported direct deck placement; those fixture failures are excluded. Final reviewed-card coverage comprises 24 Bagua, 17 Usurp and 15 Solar cases, including seven pre-existing draw/discard controls. Tests cover both player orientations, directions/origins, native previews, payment/ownership rejection, fast opposing-turn use, damage, preserved visibility/return choices, duration, both ally controllers, invalid targets and same-direction choices, decline, pending triggers, restored continuations and response negation. Champions and generic negate-trigger responses are explicit synthetic controls. Direction changes and preservation use actual card actions.

All 212 compiler cases, all reviewed-card cases, 32 existing Return to the Depths cases and 25 focused stack/negation/state-based engine cases pass. Card, engine and type-package checks pass. Evidence: `currents-{final,bagua-fast,depths-regression,engine-focused,cards-types,engine-types,types-types}.log`. Official snapshots and hashes: `currents-sources.json`. Bounded catalog scans find exactly the two named transition clauses and only Bagua's own reserve-action material-deck permission; they do not certify external permissions or other reflexive grammars.

Coverage is 3,291/4,544, with 1,253 untested across 1,008 cards and all 14 ability-free cards covered. Freshness passes; full-catalog and rules-completion gates remain red. Rules status remains 304 implemented / one partial Link Shield unit, with no stale/pending units. No new adapter, browser, hosted or cross-version acceptance is claimed.

The full engine suite passes 1,180 tests, with three skipped (`currents-engine-full.log`). Final card types pass after adding the opposing-turn controls (`currents-cards-types-final.log`).

Generation reproduces `23098f8c94b605cab5252d2340347b23b88677c993820752bca98fde755f3ea2` (`currents-generation-verify.log`); the generated-definition diff contains only Solar Providence and Usurp the Winds.


### 2026-10-16 — Material permission costs, Upkeep targeting and chosen activation variables

Reciprocity's reserve payment from the material deck did not receive its per-domain discount: cost calculation applied reserve modifiers only against the printed memory cost. Shared activation now applies reserve modifiers to the permission's reserve component for a non-reserve printed card. The compiler gives the static ability its explicit material-deck functional zone. Public actions and native previews prove 6/3/0 costs with zero/one/two qualifying domains, the zero floor, opposing/token/off-field exclusions, both controllers, snapshots, lineage/payment/timing rejection and ordinary zero-cost materialization. Basis: [Cost 6–8](https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost.md) and the official Reciprocity text.

Reciprocity also accepted activated abilities and arbitrary triggered abilities as “upkeep triggers.” Stack target classifications now carry an optional ability label, checked on the stack ability itself; plain/taxed Upkeep-negation compilation requires both triggered kind and Upkeep label. A Gloamspire activated ability is rejected even though its source also has Upkeep. Gloamspire and Prismatic Sanctuary Upkeep triggers remain legal; a Distilled Atrophy recollection trigger and card activations are rejected. Rest is paid before resolution, zero targets still summons a Drone, and Tonoris/level restrictions remain enforced. Prismatic Sanctuary's missing label is repaired. All 14 catalog paragraphs beginning with Upkeep now retain the label. Basis: [Game Terms, Label Keywords 1–3](https://rules.gatcg.com/glossary/game-terms.md).

Sablemere's and Sigil of Budding Embers' variable costs omitted chosen-variable declarations. The compiler now inspects parsed cost variable nodes, retaining existing explicit/derived declarations. It deliberately does not scan arbitrary cost text, which would misinterpret Battery Core X's name. Native previews and commands now expose X=0/1/3/21; tests assert reserve/counter payment and banishment before resolution, generated Icebound Slam in memory, lash counters, damage, invalid/missing declarations, lineage/ownership, and JSON continuation. Sablemere's opposing graveyard threshold and enabled Water requirements are also exercised. The bounded inventory finds no remaining undeclared variables in activated costs; it does not prove all variable-dependent effects or remaining player declaration families. Basis: [Cost 9](https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost.md), [Activated Abilities 1–6](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities), and printed card text. Sigil's glimmer setup uses an explicit synthetic champion ability through public actions; Hindered is independently tested through real materialization and wake-up.

Evidence under `output/grand-archive-readiness`: `material-permission-repro.log` records 15 real baseline failures (six discount, eight missing-X preview and one invalid Upkeep target). The earlier fixture and intermediate assertion mistakes are excluded from production defects. `material-permission-final.log` proves 301 tests (220 compiler plus 81 card cases), and `material-permission-compiler-final.log` rechecks all 220 compiler cases after type narrowing. `material-permission-engine-full.log` passes 1,180 tests with three skipped. Card, engine and type checks pass. `material-permission-sources.json` records official snapshots and hashes; `variable-cost-upkeep-{before,after}.json` records the bounded catalog scan. Only Reciprocity, Sablemere, Sigil and Prismatic Sanctuary definitions change; generation reproduces `d4c9285049ce725a406911e8c37f8331b35ec7e1a99f9aa0cb4269087acefaf1`.

Coverage is now 3,297/4,544, with 1,247 untested across 1,004 cards and all 14 ability-free cards covered. Seven direct markers include one previously central Hindered contract; six previously untested abilities close. Freshness passes; full-catalog completion and the one partial Link Shield rule remain red. No new browser, hosted, transport or cross-version acceptance is claimed.


### 2026-10-16 — Linked entry counters and attachment-owned restrictions

Ionizer X Ultra and Jovian Hilt X Ultra could throw “missing counter subject” when their pending On Enter triggers resolved after either the host or attachment left. Their two compiler threshold branches now explicitly use zero for a missing linked counter subject. Unrelated missing numeric subjects still fail closed. Public-action tests prove both departure paths, actual Reclaim on an ally host, both controllers and opposing hosts, threshold boundaries, counter changes in response, ignoring attachment counters, negation and JSON restoration. Link breakage and the attachment's resulting sacrifice follow [Link 1–7](https://rules.gatcg.com/glossary/keywords-and-abilities.md).

Restricted static effects executed on a linked host incorrectly used that host's controller for Champion/Class/Level restrictions. Shared numeric/characteristic derivation and ability-modifier collection/rechecks now retain the attachment controller/source for those restrictions. The host still receives the effects and controls the abilities granted to it. Staves reproduces four lineage ownership failures. Cross-controller tests cover all six restricted linked static abilities found by the exact-schema scan: Staves, Sheath of Faceted Lapis, Stabilizing Bladecore, Blast Shield, Fang of Dragon's Breath and Aqueous Armor. Actual Break Apart proves Spellshroud and its removal; Fang's granted activation pays the host's rest/durability costs and is activated by the host controller. This implements [Champion Bonus 1–3 and Class Bonus 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities.md), without changing arbitrary effect-condition evaluation.

Evidence under `output/grand-archive-readiness`: `linked-entry-departure-before.log` contains four actual crash failures; `staves-controller-before.log` contains four ownership failures. `linked-final.log` passes 373 tests (222 compiler plus 151 card cases); `linked-engine-full.log` passes 1,180 with three skipped. Card and engine type checks pass. `linked-ability-inventory.{mjs,json}` records the two linked counter reads, six restricted static abilities and exactly two changed generated card definitions (Ionizer/Jovian). `linked-sources.json` retains official snapshot hashes and the API's actual `rule` arrays. Synthetic banishment syntax, ambiguous fixture references and test type-narrowing mistakes in intermediate logs are excluded from production defects.

Full-catalog coverage is 3,300/4,544, leaving 1,244 untested abilities across 1,001 cards; all 14 ability-free cards are covered. Three direct markers were added. Freshness passes, but full-catalog completion and the one partial Link Shield rule remain red. No new browser, adapter or hosted acceptance is claimed.

Generation reproduces `b81f05abd32f077d610452328d2f0ed10fd5d4780a4b0e5596ff9e9391b3ff12` (`linked-generation-verify.log`). The first attempt caught formatter changes to the new sibling tests; the subsequent consecutive regenerations preserve tests and generated output.


### 2026-10-16 — Grouped trigger cardinality and recollection zone effects

The generic Whenever compiler discarded the “one or more” event quantifier. Sapphire generated three quest triggers for a real three-card Sink into Oblivion mill, Ruby generated four quest triggers for a real four-unit Fireworks Display damage event, and Beacon Knight generated three buff triggers for one simultaneous three-regalia entry. Six public-action failures (both controllers per card) are retained in `recollection-sapphire-repro.log`, `recollection-ruby-repro.log` and `recollection-beacon-before.log`. Beacon's simultaneous move is an explicit synthetic ability. The compiler now carries the existing `one-or-more` cardinality into ordinary/cascade triggers when specified by the event clause. The runtime's existing game-event grouping handles the corrected definitions. It does not group single-recipient damage or conditions appearing only in the effect. Exactly Sapphire, Ruby, Beacon and Lu Xun definitions change; Lu Xun's single counter-removal event was already one observation but lacked the declaration. Basis: printed event quantities and [Triggered Abilities 1–3, 10–11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities).

New public-action coverage proves Hidden Enclave's turn-player mill, Floodbloom's mandatory current top-two banishment, Washuru's current-graveyard choice and Slick Torrentrider's own-turn mill after actual transformed return. Boundaries include empty/short zones, both controllers and phase actors, default/transformed faces, response-time changes, source departure, negation, ordered simultaneous triggers, first-turn recollection skip, invalid choices and JSON restoration. An actual Tomb Sweep response changes Washuru's eligible graveyard before resolution. Pelagic does not transform when banished by Frostsworn Paladin or Glacial Binding's alternative reserve-cost payment; the former is the concrete example in the [official HVN release note](https://www.gatcg.com/article/abyssal-heaven-release-notes). These are not assertions about every possible effect-granted memory-cost context.

Sapphire's additional cases prove one quest per grouped own-deck mill and new quests for subsequent events; Ruby covers lineage, source ownership, Fire versus Water damage, one/multiple recipients and repeated events. Beacon covers Class Bonus, regalia/non-regalia and controller boundaries. Lu Xun covers Class Bonus, zero/one/three own/opposing champion counters, decline/rest, and actual one-use Empower through successive Fireballs. Explicit synthetic champion controls are identified in the suites. Initial fixture mistakes about phase over-passing, object references, type imports and other cards' printed costs/damage are excluded from production failures.

`recollection-final.log` passes 482 tests: 229 compiler and 253 card cases in eight sibling files. Card types pass. `one-or-more-trigger-{before,after}.json` records all 13 top-level triggered texts containing that phrase, including non-event uses that remain ungrouped. `recollection-zone-inventory.json` records six direct recollection mill/banish abilities, all now covered; compound effects are outside the scan. `recollection-generated-changes.json` records the four-definition diff. Official API snapshot hashes and full `rule` arrays are in `recollection-sources.json`; Pelagic edition `other_orientations` provides Slick Torrentrider's back-face text.

Coverage is 3,309/4,544, leaving 1,235 untested across 995 cards. All 14 ability-free cards are covered; nine direct ability markers were added. Freshness passes, but full-catalog completion and the one partial Link Shield rule remain red. No new adapter, browser or hosted acceptance is claimed.

Full engine validation passes 1,180 tests, with three skipped (`recollection-engine-full.log`). Generation reproduces `bcc9a9fa2ef391c9a937a79a99c7101d3469024c28cb30373c4af8227cfd7cc5` (`recollection-generation-verify.log`); all sibling tests are preserved across consecutive regenerations.


### 2026-10-16 — Native effect-granted materialization declarations

Pending effect materializations now reuse the natural-materialization announcement and payment preview with the permission context taken from the suspended resolution. The selected card, materializer, cost modifiers, cost waiver and element waiver cannot be supplied by the client. Ready declarations become current-version `answer-decision` commands. Optional/attempted materialization retains an explicit decline choice. This follows [Card Materialization 2 and 3.1–3.4](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization), checked against the live official page on this date: effect permission, legality, calculated memory costs, Floating Memory before other costs, and stack entry.

The engine's canonical payment inspector accepts the existing effect context; normal materialization behavior is unchanged. Random-memory previews stop before sampling, expose only the required amount and preserve state. Tests prove one shuffle only on actual submission, modified costs, no-cost/element-waived grants, rejecting ungranted elements, optional decline, stale/wrong-player/non-pending requests, and snapshot continuation. Native X=37 succeeds while absent from default bot answer enumeration. Synthetic declarations/permissions are explicitly identified as controls. Actual Materialize Polearm reaches the adapter native form under either controller and accepts the final identity from twelve Floating Memory candidates after restoration. The before log establishes absence of the native form, not exhaustion of that twelve-card set.

Evidence: `effect-materialization-engine-final.log` has 26 passing tests; `effect-materialization-adapter-final.log` has 19; `effect-materialization-cards.log` has six existing card cases. Fresh engine and adapter type checks pass. The earlier cached type output and early fixture mistakes are not acceptance or production-defect evidence. Random payment followed by additional choices remains unsupported; deterministic full Floating Memory plus an additional cost is exercised. No generated definitions, card coverage markers, shared protocol, or browser components changed. No new browser/hosted acceptance is claimed.

Full-catalog coverage remains 3,309/4,544, with 1,235 untested across 995 cards; all 14 ability-free cards are covered. Rules remain 304 implemented and one partial Link Shield unit, with no stale or pending units. Neither release-completion gate passes.


### 2026-10-16 — Native effect activation and reserve-only cost waiver regression

Effect-granted activation decisions now reuse canonical card announcement, cost inspection and validation with the authoritative suspended permission context. Source, activator, cost/element permissions and optional decline remain effect-owned. Paid grants retain Prepare/Imbue and attack-unit declarations. Explicit all-cost-waiver controls skip their forbidden payment choices without dropping resolution variables or targets. The supported command remains an answer to the current decision; no ordinary activation permission is created. Basis: [Card Activation 1.1–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation), checked on this date.

Real Slime Calling tests for both controllers activate two Limitless Slimes at the correct discount, using hand identities beyond the first sampled payment, then order the remaining looked-at cards and resolve the allies. They restore through JSON before submitting. The new private-source projection recognizes only the current pending play source that its actor inspected in the same resolution; it does not reveal the remaining deck or reveal the source to the opponent. Move, reorder and decision-end controls revoke retention. Synthetic controls prove native X=37, actor/version/pending checks, optional decline, all-cost and element waivers, paid Prepare/Imbue and attack-unit selection.

Validation logs: `effect-activation-engine-final.log` passes 190 command/projection tests, `effect-activation-adapter-final.log` passes 46 adapter tests, and fresh engine/adapter type checks pass. `effect-activation-privacy-final.log` covers the final optional-cause correction. Initial fixture main-deck lookup, protocol-input-kind and type-ID mistakes are excluded from production defects. No card coverage markers or generated definitions changed; no new browser, hosted or cross-version acceptance is claimed.

**Card Activation is partial again because a separate actual rules failure was reproduced.** Grim Pastiche's reserve-only waiver is compiled as `payCosts:false`. Its copied Awaken Ombre accepts X=1 and no reserve payment, even with no hand cards available; the current printed additional X+X cost is not paid. See `reserve-waiver-probe.{mjs,json}`. The [official PTM release note](https://www.gatcg.com/article/phantom-monarchs-release-notes) explicitly requires the additional cost when reserve cost is waived. Current API snapshots, including the current X+X text rather than the note's older X wording, are recorded in `effect-activation-sources.json`. The bounded inventory finds three explicit reserve-only effect waivers (Grim Pastiche, Celestial Calling, Duchess), two genuine all-cost waivers (Bertha, Facet), and Diao Chan's separately prepaid base cost. These need distinct semantics; the native preview tests do not establish the correctness of their compiler mappings.

Coverage remains 3,309/4,544, leaving 1,235 untested across 995 cards. Rules audit: 303 implemented and two partial units (Card Activation and Link Shield), with no stale/pending units. Full-catalog and rules completion remain red.

Audit checkpoint: `2026-10-16 native effect activation and reserve-only cost waiver regression; Grim Pastiche incorrectly waives Awaken Ombre additional reserve cost`.


### 2026-10-16 — Reserve-only activation waivers

Checkpoint: `2026-10-16 reserve-only activation waivers; Diao Chan replacement-payment audit remains open`.

The compiler now distinguishes the explicit reserve-only waivers on Grim Pastiche, Celestial Calling and Duchess, Six of Hearts from genuine all-cost waivers. `waiveReserveCost` is carried through suspended frames, decisions, restored snapshots, continuation execution and native previews. It removes the numeric base reserve cost after increases/decreases, preserving the canonical additional-cost pipeline. A waived printed variable base cost requires a zero declaration; X used only in an additional cost remains independently selectable. Rules basis: [Card Activation 1.3, 1.7.4 and 1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation) and [Parts of a Card — Cost 4 and 9.2](https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost), checked against current official pages on this date.

Actual Grim Pastiche copying Awaken Ombre now rejects an unpaid additional X+X cost atomically for either player. Native previews and execution pay precisely 0, 2 or 4 additional reserve for X=0/1/2 after JSON snapshot restoration, and the resulting copies resolve. These tests explicitly seed the starting omen counter; subsequent transitions are public commands. Synthetic controls separately check removing a seven-reserve increase and the zero-only printed X constraint for both reserve-only and all-cost waivers. The previous all-cost, optional Prepare/Imbue, private-source and attack-declaration controls remain green. The synthetic Imbue test initially incorrectly expected a payment to be an additional cost; Imbue instead reveals existing reserve payment, so that fixture was corrected, not treated as a runtime defect.

Validation: 203 command/snapshot engine tests pass with one existing skipped test; 262 compiler/card tests across six files pass; six effect-preview adapter tests pass. Fresh engine, card and adapter type checks pass. Logs: `reserve-waiver-{engine-final,cards-final,adapter-final,types-final,cards-types,adapter-types}.log`. Generation is reproducible at `c4cb3ff4aae51162bf031b03d57fb7a03294994c811cf45055dff3cd91905452`. The new bounded inventory is `reserve-waiver-inventory.{mjs,json}`. `reserve-waiver-confirmed-before.log` contains two actual unpaid-cost failures; its preview failures still contained an omitted optional-acceptance fixture field and are not separate production findings. Earlier snapshot argument, hand-zone selection and missing payment-order fixture errors are likewise excluded.

Card Activation remains partial pending the distinct Diao Chan replacement-payment path: it still prepays glimmer and then uses an all-cost waiver, whereas its official ruling preserves additional non-reserve costs and base reserve modifiers. This repair does not claim to fix that path. Link Shield is also partial. No coverage markers were added, no browser or hosted acceptance was performed, and program-version continuity remains an open release requirement.


### 2026-10-16 — Diao Chan effect activation and counter payment

Checkpoint: `2026-10-16 Diao Chan counter payments; impossible effect activation continuation remains open`.

Diao Chan, Enchantress's inherited ability crashed before memory selection because a derived variable read the reserve cost of an unbound selection. Public passes reproduce `missing reserve-cost` with actual Frostnip Pirouette and Freezing Gambit (`diao-chan-before.log`). The unused eager variable and separately paid printed cost are removed. The compiler now searches for a characteristic-defined private memory card, then grants activation with a resolved counter-payment method. The reference binds the ability-bearing champion and its incarnation. Canonical activation calculates the cost after modifiers and pays reserve through glimmer while preserving additional non-reserve costs. It rejects substituting reserve cards, Kindle or contribution methods for the required counter method. Reserve components within additional/optional costs retain that payment method; printed X can be chosen normally because this is payment, not a waiver. Searching and Finding 1, 1.1, 3–4 permit failure to find a characteristic-defined card in private memory before selection. An empty search resolves without activation or glimmer payment.

Actual-card tests cover both players, inherited use at two lineage levels, correct turn and rest cost, rejecting invalid/opposing memory cards, the printed Diao Chan discount, payment delayed until activation, JSON restoration, native previews, duplicate submission, insufficient counters, atomic rejection and Freezing Gambit's mandatory sacrifice. Starting glimmer and lineage are explicitly arranged fixtures. Synthetic controls separately test reserve increases, additional and optional reserve, and a chosen printed X. A malformed persisted payment reference is rejected. Initial test failures caused by the harness auto-answering forced decisions and fixture TypeScript inference are not production defects. The adapter tests independently submit the sacrifice/counter payment for both players and validate its protocol schema, payer-specific label, actor isolation and preview purity.

Validation: **344 command/snapshot/activation/search engine tests pass, one skipped; 246 compiler/card tests pass; 15 adapter tests pass** (13 existing plus two actual Diao cases). Fresh engine, cards and adapter types pass. Logs: `diao-chan-{engine-final,cards-final,adapter-final,adapter-counter,types-final,cards-types,adapter-types-final}.log`. Generated output reproduces at `6c06c8a10f43a7865a2ea635464dfacc2f9b2d17e0502f464d7b05d8d63dcd82`. The current official card snapshot and source hash are `diao-chan-source{,-provenance}.json`; the bounded Reaction Spell inventory contains 75 cards (`diao-chan-inventory.{mjs,json}`). The inventory is not a coverage claim.

**Card Activation remains partial:** after selecting actual Frostnip Pirouette with one glimmer, the required discounted cost is two. Submission fails correctly, but decline is rejected and the decision has no legal continuation (`diao-chan-unpayable-probe.mjs`, `diao-chan-unpayable.log`). Failure to find is available before selecting, but does not let a player recover after selecting an impossible activation. The Freezing Gambit row in that diagnostic omitted a required mode and is not a separate payment-stall proof. General effect-activation viability/cancellation or reselection remains necessary; absence from bounded bot enumeration must not be treated as proof of impossibility. No `@covers` marker was added for this still-incomplete ability. Link Shield, full catalog confidence, native player choices, program continuity and hosted acceptance remain open.

Rules basis: the current [Diao Chan Index ruling](https://api.gatcg.com/cards/diao-chan-enchantress), [Card Activation 1.3, 1.7–1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation), and [Searching and Finding 1, 1.1, 3–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding). The older V0.9.5 PDF was consulted during research but is not substituted for the current rule page.

Coverage bookkeeping was refreshed after this compiler change; freshness passes with unchanged totals of 3,309/4,544 covered and 1,235 untested. Rules completion still reports 303 implemented and two partial, with no stale/pending units (`diao-chan-coverage-{write,check}.log`, `diao-chan-rules.log`).


### 2026-10-16 — Private search and immediate activation continuation

Checkpoint: `2026-10-16 private search activation continuation; general mandatory activation audit remains open`.

The confirmed Diao Chan/Frostnip Pirouette stall is repaired. The search frame retains its existing failure-to-find permission for a single unrevealed selected card immediately activated by the same player through the same binding. That permission survives the pending activation and JSON restoration. Choosing decline completes the original resolution without moving the card or paying glimmer; the original rest cost remains paid. This is an interpretation of the private find-and-activate instruction as one optional choice until activation commits, based on [Searching and Finding 1, 1.1 and 3–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding), checked against the live official page on this date. It is not a general permission to decline mandatory activations.

Searches now refuse optional failure-to-find when a matching card is public or revealed. Boundaries cover face-up private-zone cards, cards revealed by this search or earlier in the same resolution, continuously revealed deck tops, unfiltered searches, multiple selected cards, and intervening instructions. A nonmatching public deck top does not suppress failure-to-find for a matching hidden card. No permission is added for random selection. Only direct `activate-card` continuations are supported by this new propagation; materialization and generic play retain their existing behavior.

Four new actual-card regressions failed before repair, while the previous 19 counter-payment tests passed. The final focused run passes **108 engine tests and 10 adapter tests**, with fresh engine/adapter types green. Both players can decline after selecting a card they cannot pay for, and can also decline the private choice when payment is possible. Adapter regressions verify pure previews, restoration, schema validation, actor isolation, unchanged glimmer/memory and duplicate rejection; existing successful additional-sacrifice/glimmer payments still pass. Logs: `search-play-decline-{before,engine-final,adapter-final,types-final,adapter-types}.log`. The original diagnostic now records insufficient-payment rejection followed by successful decline (`diao-chan-unpayable-after.log`); its Freezing Gambit row still omits modes and is not another payment defect.

The adjacent-search inventory identifies only Diao Chan; the broader inventory finds 42 effect-play nodes. These counts describe compiler structures, not tested coverage. No generated definitions or coverage markers changed. Coverage remains 3,309/4,544 abilities, leaving 1,235 untested across 995 cards; all 14 ability-free cards are covered. Card Activation stays partial pending an exact audit of mandatory/public, unfiltered, multi-card and separated effect announcements; bounded bot enumeration is not an impossibility proof. Link Shield remains partial. No new browser, hosted or cross-version acceptance is claimed.

Fresh completion gates confirm the unchanged open counts: 1,235 untested abilities and 303 implemented / two partial rules, with none stale or pending. Both complete gates correctly exit nonzero (`search-play-decline-{coverage,rules}.log`).


### 2026-10-16 — Implicit play searches and illegal materialization candidates

Checkpoint: `2026-10-16 implicit play searches; illegal materialization candidate continuation remains open`.

A `choose` whose immediate nested instruction plays the selected bound card now applies the private characteristic search permission. Matching public/revealed candidates prevent failure to find; an unfiltered instruction remains mandatory. The choice and player must match, and a single-card selection preserves its permission through the announcement. Multi-card searches can fail to find before selection, but this change does not grant independent per-card cancellation after selecting multiple cards. Rules basis: [Searching and Finding 1, 1.1, 2–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding), checked live on this date.

Two actual Materialize Polearm regressions rejected empty selection before repair. Tests now verify both controllers, snapshots before selection and announcement, no materialization payment on decline, and unchanged private card location. Halcyon Animus distinguishes eligible public regalia from nonmatching public cards; opposing public cards outside the search do not suppress failure to find. Beseech the Winds remains unfiltered and mandatory when an eligible card exists. Matching revealed cards also remain mandatory. Successful private selections still materialize and pay their printed costs.

The shared regalia helper and Supply Drone/Diana Aether Dilettante tests had negative assertions for a rules-permitted empty selection. Those assertions now explicitly prove successful private decline in separate copied matches while preserving the original successful-play and invalid-choice cases. The affected cohort passes **191 tests across 22 files**; **120 engine tests and 10 adapter tests pass**. The final boundary follow-up passes 26 tests. Fresh engine/card/adapter types pass. Adapter checks preserve the optional decision through restoration and submission, alongside Floating Memory and a synthetic X=37 declaration. Logs: `implicit-play-search-{before,engine,boundaries,card-cohort-final,adapter,engine-types,cards-types-final,adapter-types}.log`. The inventory has 30 direct choose/play nodes, eight without sibling tests; it is not complete behavior evidence. Generation reproduces `6c06c8a10f43a7865a2ea635464dfacc2f9b2d17e0502f464d7b05d8d63dcd82`. Live card API requests returned 403, so no refreshed card-source claim is made; printed facts use the repository's official catalog snapshot.

**New actual Card Materialization defect:** with Spirit of Wind, Beseech the Winds can select Explosive Rune from the material deck. The subsequent announcement fails the required Fire element, and decline is also rejected. A second fixture containing a legal Training Sword still allows the illegal selection and traps the announcement. `effect-materialization-element-probe.mjs` and `effect-materialization-element-before.log` record public commands. This requires exact candidate-legality filtering and/or reselection; allowing blanket decline would let a mandatory unfiltered instruction evade a legal alternative. Existing sufficient fixed-memory-shortfall handling does not cover this error. The rule unit is marked partial instead of inheriting the older lifecycle-complete claim. General Card Activation continuation and Link Shield remain partial as well.

Coverage remains 3,309/4,544, with 1,235 untested across 995 cards and all 14 ability-free cards covered. No markers were added. Coverage bookkeeping was refreshed for test changes. No browser, hosted or cross-version acceptance is claimed.

Fresh complete gates confirm 1,235 untested abilities and 302 implemented / three partial rules, with none stale or pending (`implicit-play-search-{coverage-complete,rules}.log`). Both complete gates correctly remain nonzero.


### 2026-10-16 — Materialization candidate eligibility

Checkpoint: `2026-10-16 materialization candidate eligibility; mandatory affordability alternatives remain open`.

Canonical preparation distinguishes definite materialization ineligibility (card type, printed cost kind, lineage/level and required elements) from missing declarations or unsupported behavior. A direct single-card choice followed by materialization persists excluded identities in a scoped resolution binding and applies that exclusion to both selection validation and presentation. It does not grant optional failure-to-find to an originally unfiltered instruction. If there are no eligible choices, resolution proceeds; if an eligible Training Sword remains, selecting nothing or declining that payable materialization remains illegal. Effect element waivers and enabled elements still permit the card. Multi-card selections are not prefiltered by this new path because earlier plays/payments can change eligibility. No bounded command search is used as an impossibility proof.

Actual Beseech the Winds/Explosive Rune tests cover both controllers, no alternative, a legal alternative, JSON restoration, invalid-input rollback and completed materialization. Enabled-element controls pass; a separately labelled synthetic Beseech grant verifies `ignoreElementRequirements`. Actual Lorraine Blademaster is excluded when the current champion cannot satisfy its level-up requirements. Four regressions failed before repair and two enabled-element controls passed. The new typed rejection initially escaped the native preview's ordinary-error handler; explicit handling now preserves unavailable/invalid responses and natural-origin filtering. Logs: `materialization-candidate-{before,preview,engine,types-final}.log`.

Validation so far: 99 focused engine tests, 191 affected card tests across 22 files, and six adapter tests pass; fresh engine/adapter types pass. The adapter proves the rejected card is absent from the restored picker, the remaining mandatory choice submits successfully, and wrong-player, empty, forged and duplicate submissions are rejected. A full engine run found two older mandatory-payment fixtures whose filtered private search was actually optional under the previous repair. Their test instruction/selection is now unfiltered, preserving the intended payment boundary; all eight tests in that file pass. Those fixture failures are not new production defects. `effect-materialization-element-after.log` reruns the original scenarios and shows completion with no eligible card, rejection of Explosive Rune when an alternative exists, and successful Training Sword materialization. Its first diagnostic run over-passed after the source had resolved; the script now stops at an empty stack.

**Card Materialization remains partial for a distinct actual affordability problem.** Beseech the Winds with a real Lorraine Crux Knight lineage has the elements to materialize The Majestic Spirit but only three memory cards after activating Beseech. Choosing the 12-memory Spirit grants decline and finishes the instruction, despite a zero-memory Training Sword alternative still in the material deck. See `materialization-unpayable-alternative-probe.mjs` and `materialization-unpayable-alternative-before.log`. The selected-card shortfall escape does not account for mandatory legal alternatives. Repair requires exact cost/alternative reasoning, without equating an absent sampled command with impossibility. This checkpoint does not certify other dependent, multi-card or separated announcements.

Rules basis: current [Card Materialization 1, 3.1, 3.3, 3.4.2](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization) and [Searching and Finding 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding). No generated card definitions or coverage markers changed. Coverage remains 3,309/4,544 abilities, leaving 1,235 untested; all 14 ability-free cards are covered. Card Activation and Link Shield remain partial too. No browser, hosted or cross-version acceptance is claimed.

Final validation: the complete engine run passes **1,264 tests with three existing skips** across 215 passing test files (`materialization-candidate-engine-full-final.log`); fresh engine and adapter types pass. Complete release gates remain red with 1,235 untested abilities and 302 implemented / three partial rules, none stale or pending (`materialization-candidate-{coverage,rules}.log`).


### 2026-10-16 — Fixed materialization affordability

Checkpoint: `2026-10-16 fixed materialization affordability; complex continuations remain open`.

The actual Beseech the Winds/The Majestic Spirit mandatory-alternative bypass is repaired. Direct single-card choices immediately followed by materialization now exclude proven fixed-memory shortfalls as well as definite eligibility failures. The canonical assessment counts every active Floating Memory card in the player's graveyard as an upper bound, preserves cost waivers, and does not infer impossibility from missing variables, modes, targets, replacement payments or contribution declarations. With only three memory and a legal Training Sword alternative, selecting the twelve-memory Spirit or choosing nothing is rejected; Sword remains mandatory and resolves. With no payable candidate, the instruction finishes. Original private-characteristic search permissions remain distinct from the injected exclusion filter.

Assessment now stops before payment, avoiding the old speculative memory shuffle. Unknown mode declarations, including optional and random modes, are retained without sampling. Tests cover both actors, JSON restoration, rejected-input rollback, actual memory payment, Floating Memory affordability, and separately labelled synthetic variable/optional-mode/random-mode controls. The initial eight-case run had four genuine choice regressions and two speculative-shuffle regressions; the two Floating Memory controls already passed (`materialization-affordability-before.log`). Corrected legacy tests now expect a proven impossible instruction to finish without a prompt. The diagnostic `materialization-unpayable-alternative-after-probe.mjs` confirms rejection of Spirit and empty/decline answers, successful Sword payment, empty stack, unchanged three memory, and Spirit still in the material deck (`materialization-unpayable-alternative-after.log`).

The affected card cohort passes 191 tests across 22 files; eight adapter tests pass, including both actors' restored filtered picker, forged/empty/foreign/duplicate rejection and native payment. Fresh engine/card/adapter type checks pass. Logs: `materialization-affordability-{cards-final,adapter-final,types-final,card-types,adapter-types}.log`. No coverage markers or generated card definitions changed. The full engine suite passes **1,275 tests with three existing skips**, across 216 passing files (`materialization-affordability-engine-full.log`).

Card Materialization remains partial: complex dependent costs/declarations, multi-card and separated instructions still require exact viability/continuation review. These unproved contexts are not all asserted to be broken. Card Activation and Link Shield remain partial. Rules basis remains [Card Materialization 1, 3.1, 3.3, 3.4.2](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization) and [Searching and Finding 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding). No browser, hosted or cross-version acceptance is claimed.

Fresh complete gates still fail for **1,235 untested abilities** (3,309/4,544 covered, all 14 ability-free cards covered) and **302 implemented / three partial rules**, with none stale or pending (`materialization-affordability-{coverage,rules}.log`). No new coverage markers are claimed.

Generation remains reproducible at `6c06c8a10f43a7865a2ea635464dfacc2f9b2d17e0502f464d7b05d8d63dcd82` (`materialization-affordability-generation.log`), with sibling card tests preserved.


### 2026-10-16 — Load Soul sequencing and tracked materialization searches

Checkpoint: `2026-10-16 Load Soul sequencing and tracked materialization searches; complex continuations remain open`.

**Compiler defect:** Load Soul's independent Gun-counter instruction was nested under its mandatory Bullet choice. With no Bullet, that incorrectly skipped the rest of the card. The same nesting hid its immediate materialization from private-search and eligibility handling. The compiler now emits a sequence of the Bullet choose/materialize instruction followed by the optional Gun instruction. Only actually adding the counters controls the lineage move. Its generated definition is regenerated from this source change. Ten real-card regressions failed before repair (both players: absent Bullet, failure to find at selection/announcement, ineligible Bullet alone/with an eligible alternative); seven positive/existing controls passed (`load-soul-before-final.log`). The first diagnostic run also had two incorrect fixture assertions for the array's bottom position; those are excluded from the production findings.

**Engine defects:** immediate play recognition now follows the first instruction of a sequence and a directly tracked materialization attempt. It crosses no preceding gameplay instruction. Private-choice permission travels only to that first instruction, and canonical eligibility/fixed-shortfall filtering uses the same recognition. Ignis Deus previously rejected failure to find at its private selection; two real-card regressions reproduce this (`ignis-search-before.log`). Its announcement decline already worked, but only because all outcome-tracked materializations were incorrectly considered optional. A public-card fixture reproduces that distinct bypass for both players (`ignis-public-attempt-before.log`). Outcome tracking now records success/failure without granting decline; command validation, bot-answer enumeration and native previews use explicit `mayDecline` permission. Real Ignis tests show private decline does not impose its lasting restriction, proven by later ordinary level-ups, while existing successful materialization cases continue to prove that restriction. Revealed legal champions remain mandatory. Public-card fixture exposure is explicit setup, not a claim about a reveal effect.

**Validation:** 451 compiler/card tests across 25 files pass, including 17 Load Soul and 14 Ignis cases. Twelve adapter tests pass, including restored private/public choices for both actors, Floating Memory payment, foreign and duplicate submission rejection, native decline and absence of the decline control when mandatory. Fresh engine/card/adapter types pass. Final focused engine validation passes 39 tests, including transparent-sequence private/public/unfiltered boundaries; an earlier expanded run passed 53. Logs: `wrapped-play-{cohort-final,cards-final,adapter,engine-final,engine-types,card-types,adapter-types}.log`. The full engine suite passes **1,286 tests with three existing skips**, across 216 passing files (`wrapped-play-engine-full.log`). Generation reproduces `283a4cd9d573f828367522b9a67fda60e5f3579bcb3886f705038b27fdda2b39`, preserving sibling tests (`wrapped-play-generation-verify.log`). Complete-gate results are recorded below.

The structural inventory `wrapped-play-search-inventory.{mjs,json}` now finds three choices with nested play instructions: Ignis Deus, Ovation Guide and Facet the Forgotten. The first two begin with tracked materialization; Facet tracks a characteristic before activating an opponent's card, and is not treated as an immediate play by this repair. The inventory is review scope, not proof all listed abilities are defective or complete. Multi-card, complex cost-dependent and intervening-instruction continuations still need review; Card Materialization remains partial, as do Card Activation and Link Shield. No coverage markers were added. The unchanged coverage total must not be read as complete behavioral confidence: these defects were found in already-marked card abilities.

Rules basis: [Searching and Finding 1.1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding), [Resolution 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution), and [Card Materialization 3.1, 3.3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization), checked live. The live Load Soul API page was unavailable, so card text uses the checked-in official catalog snapshot. No browser, hosted or cross-version acceptance is claimed.

Coverage bookkeeping is refreshed with unchanged **3,309/4,544 covered abilities, 1,235 untested across 995 cards and 14/14 ability-free cards covered**. The complete gate correctly fails for those untested abilities (`wrapped-play-coverage-{write,complete}.log`). Rules completion remains **302 implemented / three partial**, with none stale or pending (`wrapped-play-rules.log`).


### 2026-10-16 — Facet source control and opponent activation audit

Checkpoint: `2026-10-16 Facet source control; impossible opponent activation remains open`.

Facet the Forgotten's generated name restriction previously lasted whenever its source was on the field, even after the original controller lost control of Facet. Its compiler now supplies the missing `controls-subject` condition while preserving the source-on-field duration. This uses the existing rule-condition mechanism; no engine rule was weakened or replaced. The condition toggles off/on with loss/regain of control and ends when Facet leaves the field. [Continuous Effects, General Rules 2](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects) explicitly describes “as long as” conditions as switching the ability on/off; checked against the current official page.

The new actual-card sibling suite uses real arranged Merlin lineages and public commands for Facet activation, trigger targeting, optional choice, opponent-memory selection and the selected card's announcement. Both actors are covered. It verifies foreign ownership/control transitions, waived reserve and elemental requirements, additional-cost waiver for Freezing Gambit with its mode/target preserved, Merlin-bonus gating, empty memory, optional decline, name restriction, JSON restoration, and source-control/field boundaries. Control transfer/removal uses explicitly labelled synthetic zero-cost public actions because those tests isolate the source condition, not the legality of a particular printed stealing card. Two control-loss cases failed before repair and ten controls passed (`facet-control-before.log`); earlier guessed Freezing Gambit target/mode field names were fixture mistakes, corrected before the final baseline. All twelve now pass.

**Validation:** 251 compiler/card tests across three files and 37 focused engine tests pass; fresh card types pass (`facet-control-{cards,engine,types}.log`). The focused engine scope covers duration lifecycle, action rules and effect activation. No engine code changed, so this checkpoint does not claim a new full-engine run; the preceding 1,286-test full run remains historical evidence. No browser or hosted acceptance is claimed. Generation reproduces `0e8e16e355a0eaaccb5b81423c63346cc9a3c63e0d7a579b6bc62fc20a0b78b2`, with sibling tests preserved (`facet-control-generation-verify.log`). Complete-gate results are recorded below.

**Confirmed remaining Card Activation stall:** actual Facet can accept its optional activation, select Reclaim from the opponent's memory with no ally on either field, and reach a pending activation with no legal required target. The declaration fails; decline also fails, leaving the instruction suspended. `facet-impossible-probe.mjs` and `facet-impossible-{before,current}.log` record the public commands and the current field. The valid Water Barrier scenario succeeds and enforces its name restriction (`facet-activation-probe.mjs`, `facet-activation-before.log`). Candidate viability or reversible optional announcement handling must preserve the “if you do” condition; simply allowing a failed activation to fall through would incorrectly install the name restriction. Bounded bot enumeration cannot establish impossibility. This known stall means Facet receives no coverage marker despite its new passing suite.

The bounded structural inventory `source-control-duration-inventory.{mjs,json}` finds ten source-on-field effects in abilities mentioning “as long as you control.” Three currently have no condition on that node: Warrior of the Fae Realm, Sabela, Gossamer Penance and Dream Fairy. These are follow-up review candidates, not three newly reproduced bugs. The broader card text and surrounding effect structure must be checked before changing them. Card Activation, Card Materialization and Link Shield remain partial. The live Facet Index page was unavailable; printed facts use the checked-in official catalog snapshot.

Fresh coverage bookkeeping retains **3,309/4,544 covered abilities, 1,235 untested across 995 cards and 14/14 ability-free cards covered**. The complete coverage gate correctly fails (`facet-control-coverage-{write,complete}.log`). Rules completion remains **302 implemented / three partial**, none stale or pending (`facet-control-rules.log`).


### 2026-10-16 — Facet optional activation and conditional restriction

Checkpoint: `2026-10-16 Facet optional activation repaired; complex continuations remain open`.

The prior checkpoint's concrete Facet/Reclaim stall is repaired. The compiler now permits an empty card selection, gates the selected-card sequence on a nonempty binding, and wraps a direct optional activation in an outcome-tracked attempt. The selected name is tracked before that attempt; otherwise the tracking event itself would falsely count as performing the activation. A separate success condition gates the name restriction. The existing source-control condition and field duration remain. No engine production code or shared permission semantics changed.

The two original no-target cases fail before repair while twelve existing controls pass (`facet-optional-before.log`). The final twenty Facet cases exercise both actors, actual Reclaim with no own ally and with a legal own ally, atomic invalid declarations, JSON restoration, decline at selection/confirmation/announcement, payable-spell decline, successful activation and its same-name restriction, waived costs/elements, mode/target retention, bonus gating and source-control duration. Successful targeted Reclaim also proves that the target returns to hand. The source transfer/removal controls remain explicitly synthetic public actions; printed cards use actual definitions.

Validation: **259 compiler/card tests, 42 focused engine tests and six adapter tests pass** (`facet-optional-{cards,gambit,engine,adapter}.log`). Four new native adapter cases restore the pending activation, decline with/without a legal target, reject foreign and duplicate requests, preserve state during preview and prove an opponent can subsequently activate the same name. Fresh card/adapter types pass. The initial cohort command named Freezing Gambit's wrong set directory, so its ten tests were run separately using the verified PTM path; the reported total includes that successful run. No new full-engine, browser or hosted acceptance is claimed.

Rules basis: [Card Activation 1.5–1.6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation) requires legal declarations and rollback on illegality; [Resolution 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) supplies ordered resolution and optional-instruction boundaries. These were checked live during this investigation; printed Facet text uses the checked-in official catalog snapshot. This targeted compiler correction does not establish exact viability for mandatory, multi-card, declaration-dependent or genuinely intervening play instructions. Card Activation stays partial, alongside Card Materialization and Link Shield. No coverage marker is added in this checkpoint.

Fresh generation reproduces `acdea14727d9e4d31edeadc5b02152a84b0aca42792852703a32ae7cd09eb274` with sibling tests preserved (`facet-optional-generation-verify.log`). Coverage bookkeeping passes; completion correctly fails at **3,309/4,544 covered abilities, 1,235 untested across 995 cards, 14/14 ability-free cards covered** (`facet-optional-coverage-{write,complete}.log`). Rules completion correctly fails with **302 implemented / three partial**, none stale or pending (`facet-optional-rules.log`). Full-catalog release remains blocked.


### 2026-10-16 — Source-control conditions and Warrior's Sword selector

Checkpoint: `2026-10-16 source-control compiler cohort repaired; full catalog remains incomplete`.

Four generated effects omitted the printed requirement to continue controlling their source: Dream Fairy's name prohibition, Sabela's Sword power bonus, Naia's banished-Spell activation permission, and Warrior of the Fae Realm's delayed activation permission. The compiler now supplies `controls-subject` conditions. Naia combines it with its existing Spell filter. The earlier inventory treated a nonempty condition too optimistically; Naia's subtype check did not enforce source control. The fixed effects switch off/on as control is lost/regained, and end when the source leaves the field. This follows [Continuous Effects, General Rules 2](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects), rechecked live in this checkpoint.

Warrior also compiled “Sword attack card” as an Action with Sword subtype. Actual Opening Cut was therefore excluded and the optional instruction did not appear. The compiler now selects type Attack plus subtype Sword. Its future-turn permission remains separate from that selection and still requires ordinary activation payment and an awake champion. No engine production code changed.

Regression evidence uses actual cards and arranged real lineages, with explicitly synthetic fast control-transfer/removal actions to isolate the source boundary. Both player orientations are covered. The corrected initial baseline reproduces Dream Fairy, Sabela and Naia's control-loss errors and Warrior's wrong-type exclusion (`source-control-before-corrected.log`). Repairing the type allows the later-turn Warrior path to run; all eight source-control cases then fail at the control-loss assertions while two non-Spell controls pass (`source-control-duration-before-final.log`). Earlier fixture mistakes—Dream Fairy's element, Naia's champion class, automatic singleton banishment, and choosing the lineage card instead of the field champion as attack unit—are not counted as production defects.

The final sixteen cases cover Dream Fairy's real return/name ban, Sabela's bond counter and Sword power/sacrifice, Naia's Spell/non-Spell distinction, Warrior hand/memory origins, invalid own/opponent/zone choices with atomic rollback, optional decline, draw into memory, same-turn rejection, later-turn activation, source loss/regain before and after the delayed permission, source destruction and snapshot restoration. Across the compiler/card cohort, **336 distinct tests pass** (330 in the cohort, then six additional cases in the final sixteen-case boundary suite). **23 focused engine tests pass**, covering duration, action rules, continuous dependencies and timestamps. Fresh card types pass (`source-control-{cards,boundaries,engine,types}.log`). No full-engine, adapter, browser or hosted run is claimed for this compiler-only change.

The bounded ten-node inventory now has source-control conditions on all nine source-specific entries; Queen Piece's condition is instead about controlling a Chessman Pawn, as its text requires (`source-control-duration-after.json`). The inventory is a structural review aid and does not prove every card behavior. No new coverage marker is added. Card Activation, Card Materialization and Link Shield remain partial; full-catalog, player-declaration and hosted-release blockers remain open.

Fresh generation reproduces `b45c617adaa10b7ed7af95163be00978f279ef94cae8bd88a5750be09f1061c2` and preserves sibling tests (`source-control-generation-verify.log`). Coverage bookkeeping is refreshed at **3,309/4,544 covered abilities, 1,235 untested across 995 cards, 14/14 ability-free cards covered**; the complete gate correctly remains red (`source-control-coverage-{write,complete}.log`). Rules completion remains red with **302 implemented / three partial**, none stale or pending (`source-control-rules.log`).


### 2026-10-16 — Optional activation and actual deck remainders

Checkpoint: `2026-10-16 optional activation remainders repaired; mandatory and complex continuations remain open`.

Bertha, Spry Howitzer used the selected-card binding to exclude a card from “the rest,” even if its activation was subsequently declined. Its bottom-ordering prompt consequently omitted an unplayed card that remained in the main deck. Slime Calling's per-card activations and Tribute Singer's selected activation also lacked explicit optionality; the former could become unaffordable after the first payment, and the latter's public reveal did not receive private-search decline permission. Both rejected decline despite their printed optional activation. The source compiler now uses explicit optional activation instructions and moves the inspected binding from the main deck, whose current zone separates unplayed cards from activated cards. Bertha/Tribute skip the optional instruction for empty selection; Slime's per-card option applies independently to each selected card. No engine permission or global attempt semantics changed.

Rules basis: [Resolution, General Rules 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution) requires ordered resolution and the specified optional action, and [Card Activation 1.5–1.6 and 1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation) requires legal targets/payment and rollback of illegal declarations. Both official pages were rechecked live. Printed card instructions use the checked-in official catalog snapshot. The initial selection identifies candidate cards; activation remains an explicit decision during the same parent resolution.

Ten regressions fail before repair while six successful-play controls pass (`optional-remainder-before.log`). The final twenty actual-card cases cover both actors, successful and declined Bertha/Tribute activations, atomic rejection of missing Bertha targets, Tribute's memory-origin and revealed-deck paths, Slime's zero/one/two successful activations, insufficient reserve for its second selected card, chosen bottom order and snapshot restoration. Declining a memory card leaves it in memory and bottoms all revealed deck cards. Declining a deck card includes it in the bottom-ordering set. Successfully activated cards resolve into their correct zones and are not moved by the remainder instruction.

Validation: **256 distinct compiler/card cases pass** (252 in the initial cohort, with four additional final boundary cases), plus **30 focused engine cases and eight adapter cases**. Native Slime tests handle both explicit confirmations, discounted payments, second-card decline, actual remainder, read-only preview, private source projection and foreign/duplicate rejection. Fresh card/adapter types pass (`optional-remainder-{cards,boundaries,engine,adapter,card-types,adapter-types}.log`). No new full-engine, browser or hosted run is claimed. No coverage markers are added; the targeted regressions do not certify all printed gating and interactions on these cards.

The follow-up Action/Attack inventory found only Limitless Defiance and Zander, Deft Executor; both generated filters include both types, matching their text (`attack-action-selector-inventory.{mjs,json}`). It found no additional instance of Warrior's repaired selector error in that bounded text/type scan. Card Activation remains partial for mandatory, complex and other multi-card continuations. Card Materialization and Link Shield remain partial as well.

Fresh generation reproduces `32df6f695b6c03a59069f3c9d59e5779a3c733810a8cf8ca57fb7d04822a0f47`, preserving sibling tests (`optional-remainder-generation-verify.log`). Coverage bookkeeping passes at **3,309/4,544 abilities, 1,235 untested across 995 cards, 14/14 ability-free cards covered**; completion correctly remains red (`optional-remainder-coverage-{write,complete}.log`). Rules completion remains red at **302 implemented / three partial**, with none stale or pending (`optional-remainder-rules.log`). Full-catalog release remains blocked.


### 2026-10-19 Emerald target alternatives and Brew/suppress trigger evidence

The card compiler now accepts both “ally, item, or weapon” and “item, weapon, or ally” in target descriptions, preserving the not-source filter. Emerald's eight corrected ally/weapon regressions failed before repair. All 49 Emerald cases now pass, covering actual reserve/rest costs, spell execution, once-per-source rejection across turns, target ownership, Guo Jia gating, one quest per suppressed object, delayed returns and snapshot restoration. Essence Crucible adds sixteen Brew-trigger cases covering actual ingredient costs versus reserve payment, invalid ingredient rollback, lineage/functional-zone controls, repeated activation, ownership and pending-trigger restoration. No engine semantics changed.

Validation: 382 compiler/card tests, eight engine tests and fresh card types pass. Generation reproduces `5cd09f4cb34dce27fb996229a25b9cb806ebbffec9a6da38ad7b0e25001b9b42`; sibling tests are preserved. Three new markers bring coverage to 3,312/4,544; 1,232 abilities remain untested. The full-catalog gate remains red. Rules remain 302 implemented and three partial (Card Activation, Card Materialization, Link Shield), with no stale/pending units. No hosted, browser or full-engine acceptance is added.

Sources: [Suppress](https://rules.gatcg.com/glossary/game-terms#suppress) and [Brew](https://rules.gatcg.com/glossary/keywords-and-abilities#brew). Logs are under `output/grand-archive-readiness/emerald-essence-*`; corrected pre-repair evidence is `emerald-before-corrected.log`. The initial Essence token assertion and first incomplete generation attempt are diagnostic failures, not additional engine defects.


### 2026-10-19 Guo Jia entry quest coverage

Fatestone of Progress and Portentous Tanggu now have public-action tests for actual reserve activation/materialization, matching and nonmatching champion lineages, actor ownership, separate entry-trigger timing, JSON restoration, and reentry after actual Winds of Destiny suppression. The returned source adds another quest only with the bonus enabled. The tests also exclude counters on the source and opposing champion. All 12 focused cases and fresh card type checks pass; no engine/compiler behavior changed. Coverage is now 3,314/4,544, with 1,230 untested abilities. Completion remains unproven; the preceding rules audit remains the latest result.

Rules basis: [Triggered Abilities, General Rules 1, 4 and 11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities), [Champion Bonus 1–3 and On Enter 1](https://rules.gatcg.com/glossary/keywords-and-abilities), and [Suppress](https://rules.gatcg.com/glossary/game-terms#suppress). Local mirror passages were reviewed for these tests. Evidence: `output/grand-archive-readiness/guo-entry-{cards,types,coverage-write,coverage-complete}.log`.


### 2026-10-19 Conditional On Enter resolution coverage

Austere Priestess and Plasma Vanguard now have 34 public-action cases testing their Class Bonus and effect conditions separately from On Enter trigger creation. Priestess uses real arranged champion lineages, empty/nonempty hands, both actors, pending hand changes and snapshot restoration. Vanguard uses explicit synthetic class/element champions, actual Fireball to establish 0/10/11 damage, and synthetic fast recovery/damage responses to cross the threshold before resolution. The real Vanguard receives exactly three buff counters only when Class Bonus is enabled and damage is at most ten at resolution. No runtime/compiler behavior changed. An invalid synthetic recover schema caused six initial fixture failures and was corrected; all final cases and fresh card types pass.

Rules basis: [Triggered Abilities, General Rules 2.1, 4 and 11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities): keyworded On Enter triggers are separate from conditions inside their effects. Coverage is 3,316/4,544, with 1,228 untested abilities; completion remains red. Evidence: `output/grand-archive-readiness/conditional-entry-{final,types,coverage-write,coverage-complete}.log`. No new full-engine or hosted acceptance is claimed.


### 2026-10-19 Optional Fire banishment entry consequences

Direwolf Alpha's second ability and Pyrolysis Sage's entry ability now have recorded public-action tests. They cover both actors, each matching Sage class independently, a nonmatching class, absent eligible cards, optional decline, selected own Fire cards, invalid foreign/wrong-zone/non-Fire/duplicate/empty answers, atomic rejection, and JSON restoration at the selection. Actual non-Spell activation followed by two Fireballs and next-turn controls prove Empower's next-Spell-only scope and expiry. Only successful banishment grants the token or Empower. Synthetic class/element champions are explicit fixtures; no engine/compiler change was necessary.

All 50 focused cases and fresh card types pass. Two markers bring coverage to 3,318/4,544; 1,226 remain untested and the complete gate is red. Initial Fireball payment and tuple-inference errors were fixture errors, not production defects. Rules basis: [Empower 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#empower-n), [Summon 1–3](https://rules.gatcg.com/glossary/game-terms#summon), and the printed optional “if you do” instructions. Evidence: `output/grand-archive-readiness/fire-banish-entry-class-{final,types-final}.log` and `fire-banish-entry-coverage-{write,complete}.log`. Prior rules/generation checks remain the latest evidence; no new hosted acceptance is claimed.


### 2026-10-19 Temporary self-entry effects

Prototype Pistol and Capricious Lynx now have tests for separate entry-trigger timing, Class Bonus, actor ownership, same-name field isolation, snapshot restoration and end-of-turn expiry. Pistol's real Steel Slug attack deals one additional damage only during the entry turn with matching class. Lynx attacks below Pride 4 after the removal effect, then rejects the same source's attack next turn when Pride returns. Synthetic class champions are explicit. All 17 focused tests and fresh card types pass, with no runtime/compiler change. Initial import/type issues were fixture errors.

Coverage is 3,320/4,544; 1,224 abilities remain untested and completion remains red. Logs: `output/grand-archive-readiness/temporary-self-entry-{combat,types-final,coverage-write,coverage-complete}.log`. Prior generation and rules audits remain the latest evidence; no new full-engine or hosted proof is claimed.


### 2026-10-19 Class Bonus recollection aging

The aging-potion contract now covers both actors, matching/nonmatching class fixtures, field/graveyard controls, own/opposing recollections, repeated cycles and pending-trigger JSON restoration. Liquid Amnesia and Aqua Vitae gain coverage for their Class Bonus triggers; Wildgrowth Elixir and Distilled Atrophy remain enabled with nonmatching champions because their text has no Class Bonus. Counter changes wait for trigger resolution, and memory remains unchanged until the later turn-based recollection action. Tempus Stalker's existing phase tests also pass. No runtime/compiler behavior changed.

All 64 focused tests and fresh card types pass (`output/grand-archive-readiness/aging-class-{cards,types}.log`). Coverage is 3,322/4,544, with 1,222 untested; the complete gate remains red (`aging-class-coverage-{write,complete}.log`). Rules basis: [Recollection Phase, General Rules 1.1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-recollection-phase). No new full-engine or hosted acceptance is claimed.


### 2026-10-19 Gather and suppression damage triggers

Cinderbloom Tender and Buffeting Hurricane add coverage for their keyword-action damage triggers. Actual Harvest Herbs and Scattering Gusts drive the events. Tests cover both actors, class/zone restrictions, ordinary ally entry as a non-Gather control, repeated Gather, opposing Gather, zero/one/two suppressed objects, either champion as Hurricane's target, invalid target rollback, snapshot restoration and delayed returns without extra damage. Tender damages only champions; Hurricane generates a separate targeted trigger per suppressed object. Synthetic class/element champions are explicit controls; no runtime/compiler behavior changed.

All 60 focused cases and fresh types pass (`output/grand-archive-readiness/gather-suppress-damage-{cards,types}.log`). Coverage is 3,324/4,544, with 1,220 untested; full release completion remains unproven. Rules basis: [Gather 1–3 and Suppress](https://rules.gatcg.com/glossary/game-terms) and [Triggered Abilities 1, 10–11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities). No new broad engine or hosted proof is claimed.


### 2026-10-19 Red Slime and Furnace Drone death damage

Red Slime now has public-action tests for sacrifice through Umbilical Ritual, lethal Fireball damage and Reclaim as a non-death control, with both actors, matching/nonmatching classes and zero/two buff counters. A synthetic fast buff action sets up the stat boundary. Its pending death trigger survives snapshot restoration and deals three/five total damage to each remaining ally, kills the smaller ally and excludes champions. Furnace Drone adds own/opposing champion targets, class controls, lethal Fireball, Reclaim, invalid ally-target rollback and restored declarations.

The initial Red Slime failures were test errors: ally damage is recorded in temporaryDamage, so asserting damage alone read zero. An initial event-source diagnosis was disproved by the event trace. The attempted compiler change and its regression assertion were reverted; final tests pass against the original compiler. No runtime/compiler fix is retained. All 273 compiler/card cases, four focused engine LKI cases and fresh card types pass (`output/grand-archive-readiness/slime-drone-death-corrected.log`, `slime-death-engine.log`, `slime-death-types-final.log`).

Rules basis: [Card and Object Information, Last-Known Information 1–1.2](https://rules.gatcg.com/game-mechanics/game-mechanics-card-and-object-information): On Death effects examine information before departure. The separate source-counter interpretation questions in earlier checkpoints are not resolved by these power-stat tests. No new broad engine, browser or hosted acceptance is claimed.

Generation reverified the unchanged fingerprint `5cd09f4cb34dce27fb996229a25b9cb806ebbffec9a6da38ad7b0e25001b9b42`, preserving sibling tests (`slime-death-generation-verify.log`). Coverage is 3,326/4,544, with 1,218 untested and all 14 ability-free cards covered; the complete gate remains red (`slime-death-coverage-{write,complete}.log`).


### 2026-10-19 Attack-triggered player milling

Breakwater Cadet and Soaked Slash add 96 cases covering both actors, Class Bonus, either player as target, zero/one/three-card decks, attacks by other sources, real attack-card declaration, invalid target rollback and restored triggered declarations. Only the source's attack causes milling; the selected deck loses exactly its available top two cards and combat completion does not repeat the effect. No runtime/compiler change was needed. Synthetic class/element champions are explicit fixtures.

All 101 focused cases including the existing Deluge tests and fresh card types pass. Coverage is 3,328/4,544; 1,216 remain untested and completion is red (`output/grand-archive-readiness/attack-player-mill-{cards,types,coverage-write,coverage-complete}.log`). Rules basis: [On Attack 1.1–1.2](https://rules.gatcg.com/glossary/keywords-and-abilities#on-attack) and the printed targeted deck-to-graveyard instructions. No new broad engine or hosted proof is claimed.


### 2026-10-19 Class-restricted death Powercell summons

Machined Monstrosity and Powered Swordsman now use an expanded death-Powercell contract for both actors, matching/nonmatching classes, lethal combat, sacrifice, bounce, source movement after death, ownership, exact token count, rest state and JSON restoration. Monstrosity's token enters rested; Swordsman's enters awake. Existing Powered Bishop, Powered Armsmaster and Delivery Droid tests still pass. Actual Enraged Boars combat uses explicit synthetic level-five class/element champions. No runtime/compiler behavior changed.

All 86 focused cases and fresh types pass (`output/grand-archive-readiness/death-powercell-class-{cards,types}.log`). Coverage is 3,330/4,544, with 1,214 untested and full completion red (`death-powercell-class-coverage-{write,complete}.log`). Printed rest state and Class Bonus remain card-specific constraints. No new broad engine or hosted proof is claimed.


### 2026-10-19 Class-restricted rested entry summons

Cell Vanguard and Slime Swarm gain tests through the shared entry-summon contract, now supporting both actors, Class Bonus controls and JSON restoration. Tests check exact token count, owner/controller, rested state, existing own/opposing token isolation and separate entry-trigger timing. All eleven prior consumers retain coverage. Synthetic class/element champions are explicit. No runtime/compiler change was needed.

All 104 distinct cases pass across the first run and focused Glassgale Flock retry; fresh card types pass. Six existing Glassgale cases exceeded the initial five-second default but passed with the package's standard two-worker/15-second settings. Logs: `output/grand-archive-readiness/entry-summon-class-{cards,glassgale-retry,types}.log`. Coverage is 3,332/4,544; 1,212 remain untested and the complete gate stays red (`entry-summon-class-coverage-{write,complete}.log`). Prior generation/rules checks remain the latest evidence; no new hosted proof is claimed.


### 2026-10-19 Class Bonus Vigor timing

Lucca, Gateway Manager and Sturdy Droid gain Vigor coverage through the strengthened helper. Both actors and class states are checked, with actual attacks to rest the source and a control ally, a separate end-phase trigger, restoration before resolution and observation into opposing recollection. Only the enabled source wakes; the control stays rested. Existing Fervent Beastmaster and Windrider Vanguard cases pass. Synthetic class champions are explicit; no runtime/compiler behavior changed.

All 19 focused cases and fresh types pass (`output/grand-archive-readiness/class-vigor-{cards,types}.log`). Coverage is 3,334/4,544, with 1,210 untested and completion red (`class-vigor-coverage-{write,complete}.log`). Rules basis: [Vigor 1](https://rules.gatcg.com/glossary/keywords-and-abilities#vigor). Prior generation/rules checks remain the latest evidence; no new hosted proof is claimed.


### 2026-10-19 Fluffy Shopkeep optional material payment

Sixteen public-action cases pass for both actors: insufficient materials, declined payment, exact-two automatic payment, larger-pool choice, atomic invalid selection rejection, restored pending choice, exact banishment and top-card draw into memory. Fresh card types pass. No runtime/compiler change was needed. Drawing Cards general rule 1 supplies the top-card/memory destination rule. Logs: `output/grand-archive-readiness/fluffy-material-{cards,types,coverage-write,coverage-complete}.log`. Coverage is 3,335/4,544; 1,209 remain untested and completion remains red. Dungeon Guide remains unreviewed; prior generation/rules checks remain the latest evidence. No hosted acceptance is claimed.


### 2026-10-19 Dungeon Guide random payment and level-up

Twelve public-action cases and fresh card types pass. Both actors exercise declined/accepted random memory payment, no/one/two compatible real champion destinations, deterministic snapshot replay, invalid destination rollback, restored level-up selection, waived materialization costs and Rai’s On Enter counters. No runtime/compiler change was needed. Initial failures were fixture errors, not evidence of a runtime defect. Rules basis: Game Terms, Level Up 1–3 (next base level, direct level-up and entry triggers). Logs: `output/grand-archive-readiness/dungeon-level-{cards,types,coverage-write,coverage-complete}.log`. Coverage is 3,336/4,544; 1,208 remain untested. Completion remains red; prior generation/rules checks remain the latest evidence, with no new hosted acceptance.


### 2026-10-19 Entry Agility 3

Chasing Shadows and Nimble Court Assassin gain coverage for both actors, one/two grants, separate end-phase trigger ordering, restored triggers, exact memory return with insufficient-memory fallback, invalid choice rollback, opponent isolation and cleanup expiration. Seventeen focused tests and fresh card types pass. Rules basis: Keywords and Abilities, Agility 1–4. Synthetic element-enabled champions isolate the entry grant. No runtime/compiler change was needed. Logs: `output/grand-archive-readiness/entry-agility-{cards,types,coverage-write,coverage-complete}.log`. Coverage is 3,338/4,544; 1,206 remain untested. Full-catalog completion remains red. Prior generation/rules checks remain the latest evidence; no new hosted proof is claimed.


### 2026-10-19 Ally-sacrifice counter triggers

Judas, Claret Intercessor and Perfusive Envelopment gain coverage for both actors and either player sacrificing, source field/graveyard state, restored pending triggers and repeated sacrifices. Lethal Fireball damage, Reclaim and Speed Potion sacrifice prove non-sacrifice and non-ally boundaries. Synthetic element-enabled champions isolate the trigger. No runtime/compiler change was needed. Rules basis: Game Terms, Sacrifice 1–3. Ninety focused tests (including existing Perfusive cases) and fresh types pass (`output/grand-archive-readiness/ally-sacrifice-counter-{cards,types}.log`). Coverage is 3,340/4,544; 1,204 remain untested (`ally-sacrifice-counter-coverage-{write,complete}.log`). Completion remains red; prior generation/rules checks remain the latest evidence. No new hosted acceptance is claimed.


### 2026-10-19 Phase-triggered wither placement

Shriveling Vines and Nightshade gain coverage for both actors, correct/opposing phases, all four eligible object categories, exact counter amounts and restored trigger declarations. Champions, tokens, wrong-controller/zone objects and invalid selection counts are rejected atomically. Thirty-four focused cases and fresh card types pass (`output/grand-archive-readiness/phase-wither-{cards,types}.log`). No runtime/compiler change was needed. Printed triggers supply placement timing; Counters, Wither 1–5 govern subsequent main-phase payment, which is not newly audited here. Coverage is 3,342/4,544; 1,202 remain untested (`phase-wither-coverage-{write,complete}.log`). Completion remains red; prior generation/rules checks remain the latest evidence. No new hosted acceptance is claimed.


### 2026-10-19 Level-up event damage binding repair

Ravenous Pyre failed four card regressions because generic event-subject referenced the incoming inner-lineage card instead of the stable champion. Trigger default bindings now use the champion for this event; incoming-card event matching and explicit pattern bindings remain intact. Both materialization and effect-driven leveling now deal the printed two damage. Scepter of Lumina covers own/opposing leveling, source presence, invalid targeting and restored declarations. Rules basis: Game Terms, Level Up 1–3. Thirty-two card tests and 117 related engine tests pass, with fresh types for both packages (`output/grand-archive-readiness/level-up-damage-{cards,engine,types,engine-types}.log`). Coverage is 3,344/4,544, with 1,200 untested; rules remain 302 implemented/3 partial/0 stale (`level-up-damage-coverage-{write,complete}.log`, `level-up-damage-rules.log`). Both completion gates remain red. Singed Emotions shares this event-subject path and still requires separate behavior coverage. No new full-engine or hosted acceptance is claimed.


### 2026-10-19 Singed Emotions delayed level-up regression coverage

Sixteen cases verify the preceding binding repair through Singed Emotions: both controllers, either champion, one/two copies, repeated levels, ordering/restoration of delayed triggers and expiration at the beginning of the controller’s next turn. Blank champion faces and synthetic level-up actions isolate the event. No additional runtime change was needed. All cases and fresh card types pass (`output/grand-archive-readiness/singed-level-{cards,types}.log`). Coverage is 3,345/4,544; 1,199 remain untested (`singed-level-coverage-{write,complete}.log`). Full-catalog completion remains red; the preceding rules audit remains 302 implemented/3 partial/0 stale. No new full-engine or hosted acceptance is claimed.


### 2026-10-19 Domain entry damage

Entrenched Fortress and Airship Captain gain coverage for both actors, friendly/opposing target champions, Fortress ally targets, Captain controller/type/source-zone restrictions, invalid target rejection, restored declarations and exact damage isolation. Rules basis: Game Terms, Unit 1 (champions and allies). Synthetic element-enabled champions isolate the behavior. Twenty-four cases and fresh types pass (`output/grand-archive-readiness/domain-entry-damage-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,347/4,544; 1,197 remain untested (`domain-entry-damage-coverage-{write,complete}.log`). Completion remains red. Latest rules evidence remains 302 implemented/3 partial/0 stale; no new full-engine or hosted proof is claimed.


### 2026-10-19 Entry self-damage and prevention

Bloodseeker Magus and Forgelight Blade gain both-actor/class-state tests for separate entry triggers, snapshot restoration, exact controller damage and unaffected opposing champions/allies. Penumbral Waltz supplies real prevention; a synthetic three-damage follow-up demonstrates that unpreventable Magus damage leaves prevention intact while Blade consumes it. Rules basis: Damage general rule 3 (unpreventable damage bypasses prevention). Eighteen cases including existing Blade power tests and fresh types pass (`output/grand-archive-readiness/entry-self-damage-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,349/4,544; 1,195 remain untested (`entry-self-damage-coverage-{write,complete}.log`). Completion remains red; latest rules audit remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Cost-limited entry destruction

Fatestone of Heaven and Perishing Florets gain both-actor/ownership tests across printed cost boundaries and five non-champion object categories. Explicit blank cost fixtures isolate memory/reserve comparisons. Invalid targets fail atomically; restored declarations destroy eligible objects into the proper zone, and self-destruction is legal. All 136 focused cases and fresh types pass (`output/grand-archive-readiness/entry-cost-destruction-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,351/4,544; 1,193 remain untested (`entry-cost-destruction-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Entry draw then discard

Aenean Guttering Flames and FlameTech Shield gain both-actor coverage for draw/discard sequencing, new/old card choices, automatic sole-card discard, deck-out before discard, invalid choice rollback and restored choices. Shield uses a real ally-link declaration. Rules basis: Drawing Cards 1 and 6. Forty-four cases including existing discount/link tests and fresh types pass (`output/grand-archive-readiness/entry-draw-discard-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,353/4,544; 1,191 remain untested (`entry-draw-discard-coverage-{write,complete}.log`). Completion remains red; separate Link Shield questions remain unresolved. Latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Type-filtered boon scavenge

Lesser Boon of Enchantment and Lesser Boon of Territories join the strengthened shared scavenging contract. All three Pantheon actors cover first/tenth/eleventh-card match boundaries, no match, short decks, exact transfers, unrevealed prefix preservation, randomized bottom remainder and deterministic restored replay. Payment/repeated-bestow rejection and opposing-player isolation remain covered. Rules basis: Game Terms, Scavenge N 1. All 150 cases across five consumers and fresh card types pass (`output/grand-archive-readiness/boon-type-scavenge-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,355/4,544; 1,189 remain untested (`boon-type-scavenge-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Entry Raccoon ally scavenge

Lotor Trinket and Bandit, Gaze Leader gain both-actor tests for the conjunction of Raccoon and ally, first-match stopping, the six-card limit, short/empty decks and snapshot-deterministic bottom randomization. Two real eligible Raccoons and an explicit synthetic non-ally Raccoon probe isolate the filter. Ordered deck setup is asserted; initial failures were fixture-order assumptions. Rules basis: Game Terms, Scavenge N 1. All 48 cases and fresh types pass (`output/grand-archive-readiness/raccoon-scavenge-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,357/4,544; 1,187 remain untested (`raccoon-scavenge-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Top-four entry ordering

SignalTech One and Idle Fatestone gain both-actor tests for deck sizes zero/one/three/four/six, selected top order, untouched suffix, invalid selection rollback and restored ordering decisions. Opposing deck projections stay hidden and no public card-reveal events are emitted. All 40 focused cases and fresh card types pass (`output/grand-archive-readiness/entry-top-four-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,359/4,544; 1,185 remain untested (`entry-top-four-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Level-up recovery

Hydrating Fractal and Wavekeeper’s Bond gain both-actor tests for source presence, own/opposing champion leveling, materialization/effect-driven routes, zero/one/four damage and restored pending triggers. Recovery waits for resolution, affects only the controller’s champion and clamps at zero. Explicit blank champions and synthetic injury/level-up actions isolate the event. Rules basis: Game Terms, Recover 1–2 and Level Up 1–3. All 96 cases and fresh types pass (`output/grand-archive-readiness/level-up-recovery-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,361/4,544; 1,183 remain untested (`level-up-recovery-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Lustrous Slime death recovery

Both actors earn zero/one/three buff counters through printed entry reveals and sacrifice the Slime with zero/one/five champion damage. Restored death triggers retain the departed counter count after graveyard cleanup, and assertions precede Umbilical Ritual’s separate recovery. Reclaim proves no recovery on bounce. Synthetic injury actions/champions isolate the behavior. Thirty-seven tests including the existing keyword case and fresh types pass (`output/grand-archive-readiness/slime-death-recovery-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,362/4,544; 1,182 remain untested (`slime-death-recovery-coverage-{write,complete}.log`). Completion remains red; Fatestone of Heaven’s transformed death remains unreviewed in this group. Latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted proof is claimed.


### 2026-10-19 Heavenly Drake transformed death recovery

Fatestone of Heaven transforms through its printed ability using three Luxem payment cards. Both actors cover zero/two/five damage, sacrifice/combat death, default-face reset before restored trigger resolution and no recovery on untargeted bounce. Ritual’s separate recovery remains pending for assertions. Synthetic champions/injury/bounce probes are explicit. Rules basis: Double-faced Cards 3–4 and Game Terms, Recover 1–2. All 90 cases including existing entry destruction and fresh types pass (`output/grand-archive-readiness/drake-death-recovery-{cards,types}.log`). No runtime/compiler change was needed. Coverage is 3,363/4,544; 1,181 remain untested (`drake-death-recovery-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Foster Automaton Drone rewards

Novice Mechanist and City Protector cover both actors, source/other/no recent damage, delayed Foster after damage-history expiration, restored pending summon triggers, exact token ownership/readiness and no repeated reward on subsequent recollections. Rules basis: Keywords and Abilities, Foster 1; Game Terms, Fostered 2–4. Twelve tests and fresh card types pass (`output/grand-archive-readiness/foster-drone-{cards,types}.log`). Initial fixture failures were missing Automaton Drone registration; no runtime/compiler fix was needed. Coverage is 3,365/4,544; 1,179 remain untested (`foster-drone-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Doubled Pawns Alice timing bonus

Both actors and matching/nonmatching lineage cover own/opposing main and recollection activation, restored pending activation, Taunt on exactly the two new Pawns, unaffected existing friendly/opposing Pawns, attack legality and next-turn expiry. Blank lineage champions isolate the bonus. Rules basis: Keywords and Abilities, Taunt 1–3; printed Alice Bonus and activation timing. All 18 tests including existing summon cases and fresh card types pass (`output/grand-archive-readiness/doubled-pawns-{cards,types}.log`). No runtime/compiler fix was needed. Coverage is 3,366/4,544; 1,178 remain untested (`doubled-pawns-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Unity’s Gale delayed Crowd’s Favor

Both actors cover own/opposing targets, no damage, damage before/after casting, return to hand and control changes in both directions through Fireball, Reclaim and Ordained Charisma. Restored end-phase triggers check current damage/control, award only the caster and consume the one-use trigger. Twenty-two tests including existing life-bonus cases and fresh card types pass (`output/grand-archive-readiness/unitys-gale-{cards,types}.log`). Blank champions and a two-player fixture isolate behavior; this is not Pantheon integration acceptance. No runtime/compiler fix was needed. Coverage is 3,367/4,544; 1,177 remain untested (`unitys-gale-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Aenean Flurry of Fire damage instances

Both actors, matching/nonmatching class, levels four/five/six and own/opposing ally/champion targets exercise actual activation and restored resolution. Event history proves two or four separate one-damage instances, correct source/recipient identity and undamaged other units. Invalid payment/target declarations reject without mutation. Rules basis: Damage, General Rules 16 (card wording determines damage instances). All 48 tests and fresh card types pass (`output/grand-archive-readiness/aenean-flurry-{cards,types}.log`). Blank class/level champions isolate restrictions; no runtime/compiler fix was needed. Coverage is 3,369/4,544; 1,175 remain untested (`aenean-flurry-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Fulminating Storm optional counter removal

The compiler discarded “up to” when removing champion counters, forcing Fulminating Storm to remove the maximum. Twenty-eight real-card regressions failed before repair; four zero-counter controls passed. The parser now uses the existing bounded counter-allocation effect for “remove up to N ... from your champion,” retaining fixed-count removal. Actual removal remains the source of both damage and rounded-down class draws. Both actors cover zero/partial/maximum choices, availability/cap, invalid allocations, restored decisions and untouched opposing counters. Synthetic setup actions seed counters through public effects. Rules basis: printed up-to choice and Drawing Cards, General Rules 1–2.

Validation: 264 card/compiler tests, two engine allocation tests, one native-adapter allocation test and fresh card types pass (`output/grand-archive-readiness/fulminating-storm-{cards,engine,adapter,types}.log`). No engine/protocol changes were required. Generation reproduces `c149f9d932bce705d55711371b1470a1123ca82d8951c024a6064eb9cc76b7fd` (`fulminating-storm-generation-verify-retry.log`). The first verifier reported sibling-test changes; the hash-instrumented retry preserved every sibling test across both runs. Coverage is 3,371/4,544; 1,173 remain untested (`fulminating-storm-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Stand Before the Queen prevention provenance

The reward listened to all prevented damage instead of damage prevented “this way.” Two real-card regressions failed when unrelated prevention protected another unit. Prevented-damage events now retain their concrete replacement-instance identity. Replacement execution publishes its identity when requested; a modifier can bind the preceding replacement, and its delayed event pattern can require that identity. This preserves separate damage-source identity and survives snapshots. The compiler also uses the existing any-opponent-in-turn-order payment route for “unless an opponent pays.”

Both actors test Sheen seven/eight, own shield versus unrelated shields on the same/different unit, paid/declined responses, invalid payment rollback, restored shields/payment decisions, first-only triggering and expiry. Mastery/counter/shield/damage setup is synthetic and explicit. All 265 card/compiler cases, 42 replacement/payment/snapshot engine cases and fresh card/engine types pass (`output/grand-archive-readiness/stand-queen-cards-final.log`, `stand-queen-{engine,types,engine-types}.log`). Generation reproduces `19dbd82bff0989959a7e51963b3bb67bb14ba7d12a5df2f6707b62a41caefc83` (`stand-queen-generation-verify.log`). Coverage is 3,372/4,544; 1,172 remain untested (`stand-queen-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Aella activated suppression

Both actors cover friendly/opposing ally/item/weapon targets, main/end-phase activation, invalid self/champion/graveyard/duplicate/Spellshroud targets, atomic rejection without spending the discount, first-free/subsequent-paid activations, restored resolution and delayed return ownership/timing. Actual Scattering Gusts removes and returns Aella, proving a fresh source incarnation receives the discount again. Rules basis: Game Terms, Suppress 1–3; printed source activation discount and “As a Spell.” All 27 tests including the earlier across-turn regression and fresh card types pass (`output/grand-archive-readiness/aella-suppress-{cards,types}.log`). No runtime/compiler fix was needed. Coverage is 3,373/4,544; 1,171 remain untested (`aella-suppress-coverage-{write,complete}.log`). Completion remains red; no marker is inferred for the separate Fast Activation ability. Latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Lesser Boon of Distance activation/resolution distinction

Real three-player Pantheon games exercise every actor/target owner, Ranger allies/champions, face-down rejection, bestowal, invalid targets/payment, restored activations and cross-turn limits. A synthetic fast negation consumes an activation while not advancing the successful-resolution count. Three successful resolutions draw exactly one top card into memory, never hand; a negated use prevents that reward within the three-activation cap. The fourth activation rejects after another turn. Blank matching-class champions isolate the printed ability. Rules basis: Game Terms, Distant 1–3, and printed activation/resolution limits. All 38 cases including Class Locked and fresh card types pass (`output/grand-archive-readiness/boon-distance-{cards,types}.log`). No runtime/compiler fix was needed. Coverage is 3,374/4,544; 1,170 remain untested (`boon-distance-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. Local Pantheon execution does not prove hosted flows.


### 2026-10-19 Distilled Water sacrifice and Brew state

Both actors use actual Brew/ordinary activation and sacrifice before resolution. Restored pending abilities draw exactly the top card only for the brewed source; repeated graveyard activation rejects atomically. Actual Aella suppression and return clears Brew state. Empty-deck loss occurs only when a draw is required. All 17 tests including existing Brew recipe cases and fresh card types pass (`output/grand-archive-readiness/distilled-water-{cards,types}.log`). The initial empty-deck assertion used a nonexistent result field; winnerIds verifies the actual outcome. No runtime/compiler fix was needed. Coverage is 3,375/4,544; 1,169 remain untested (`distilled-water-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 Soothing Potion draw/recovery sequence

Both actors use real Brew/reserve activation with zero/two/five champion damage and zero/one/three deck cards. Restored pending sacrifice abilities draw the correct top cards, recover at most three, preserve memory/opponents and reject repeated sacrifice. Both empty-deck draw boundaries produce the expected loss. The initial “no recovery after first draw failure” assertion was incorrect: [Ending the Game, rule 2](https://rules.gatcg.com/general-rules/general-rules-ending-the-game) and [Game Effects, rule 2](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-game-effects), rechecked live, put game-ending checks before the next Opportunity. Recovery within the current resolution is retained. Synthetic injury actions isolate recovery.

All 42 cases including Brew recipe tests and fresh card types pass (`output/grand-archive-readiness/soothing-potion-{cards,types}.log`). No runtime/compiler fix was needed. Coverage is 3,376/4,544; 1,168 remain untested (`soothing-potion-coverage-{write,complete}.log`). Completion remains red; latest rules evidence remains 302 implemented/3 partial/0 stale. No new hosted acceptance is claimed.


### 2026-10-19 — Tristan payment correctness and high-volume processing

Actual 2,025-reserve payment reproduced the fixed 1,000-step transaction ceiling in both actor seats. Activated Abilities general rules 1–2 require paying the printed cost before the ability enters the stack. The kernel now budgets the initial finite batch plus 1,000 expansion steps by default; explicit limits remain absolute. Default and configured branching replacement guards still reject runaway processing.

Profiles exposed repeated static-source scans and repeated full-batch field-departure searches during trigger discovery. Rule/replacement discovery now uses the conservative static-source index, retaining self-activation and entering sources. Printed and chained static grants/copies retain a full source superset. Trigger discovery indexes latest field departures once per batch while preserving entry cutoffs and level-up discovery.

Validation: seven card tests pass (108.85 seconds total; 107.93 seconds test execution), plus six transaction-safety, 41 initial cost/continuous, 38 final granted-rule/ability/continuous, 47 replacement and 179 ability/trigger tests. Suites overlap; counts are not additive. Fresh engine/card types pass. Two stress cases exceeded the original 30-second limit; these 2,025-card scenarios use an explicit 60-second timeout. High-volume performance remains unresolved despite the correctness fix. No full-catalog or hosted readiness claim follows from these scoped checks.

The permanent granted On Hit attack chain remains unverified, so no additional coverage marker is added. Coverage stays 3,376/4,544; 1,168 untested. Evidence is under `output/grand-archive-readiness/tristan-ascendant-*`.


### 2026-10-19 — Tristan combat-chain proof and remaining ownership gap

Both actors chain Clean Cut through two Ominous Shadows, with 2/5/8 cumulative damage, paid rest costs, correct intent hosts and current attack intent IDs, invalid non-phantasia choice rejection, snapshot restoration at On Hit, final decline and graveyard cleanup. The grant persists to a later turn. Combat fixtures use an explicit synthetic champion-ability reserve discount; separate tests still pay the full 2,025 cards. Intent general rules 2–4, Damage Step rule 3.1 and the card’s explicit ally-intent instruction inform these assertions.

The combined 11 tests pass in 61.64 seconds. Four small combat cases pass after the synthetic item’s required class was corrected; fresh card types pass. All 179 ability/trigger tests and engine types pass. Batch-local trigger results for unchanged sources, per-source movement indexing and context-independent hosted-keyword source indexing remove repeated discovery scans. Gates and recipient applicability still evaluate normally, and changed/LKI discovery paths are not cached. Evidence: `tristan-chain-{final,small-final,triggers,types,engine-types}.log`.

Do not credit the whole ability yet. The compiler uses controller-filtered collection.player for printed ownership, requiring a cross-control regression and correction. The combined high-card-count combat stress reproduction remains performance-unverified; its source snapshot is retained in the audit output. Coverage remains 3,376/4,544; 1,168 untested. These local tests do not establish hosted readiness.


### 2026-10-19 — Tristan ownership correction and coverage checkpoint

Four cross-control regressions failed before the fix: an owned attack lost Tristan’s permanent grant after moving to another controller’s intent. Both actors test transfers before and after activation, then snapshot/restore. A synthetic item discounts the activation and transfers the attack cards; actual Tristan and Transcendental Rite provide the grant and Ascendant gate. Separate card regressions retain full 2,025-reserve payment coverage.

Control and Ownership rules 5–8 distinguish owner from current controller and preserve ownership across control changes. GrandArchiveCollection now supports `owner` in addition to its unchanged controller-based `player` filter. Runtime filtering supports either constraint or their intersection, and the compiler uses owner for Tristan’s “attack cards you own.” The foreign-owned attack is excluded even when controlled by the activating player.

Validation: 245 compiler/card tests, 10 ownership/control tests, final four ownership/intersection assertions, and fresh engine/card types pass. Generated output is reproducible at `6c1aee8307b26195d217dfd5fd8ea7caccb689b1e70e18499544976e0f390028`; all 1,946 sibling test hashes stay unchanged on retry. The original verifier’s sibling-test-change failure is retained separately. Evidence: `tristan-owner-*` in the audit output.

Ability sSIDPfkmkw-a2 is now recorded from payment, choice, persistence, chain and ownership evidence. Coverage is 3,377/4,544 with 1,167 untested and all 14 ability-free cards covered; the complete gate remains red. High-card-count combined combat performance and hosted acceptance remain unverified. No release-readiness claim follows from this checkpoint.


### 2026-10-19 — Combined Tristan stress behavior and duration performance

The combined 2,025-card payment plus two-shadow chain now passes for one actor, including restored decisions, rest costs, intent transfers, 2/5/8 damage and final cleanup. Actual payment and all chain steps execute in the same large state. Profiling led to early rejection of irrelevant effect kinds during control/static-ability duration scans, and a per-state cleanup-history index that is invalidated when the transaction’s private history buffer grows. A regression warms the index, appends real committed cleanup events, checks expiration, preserves an effect created after the cleanup event, and verifies the same outcome on a fresh state/history view.

The measured full stress run took 30.30 seconds (29.48 seconds in the test), versus 38.61 seconds in the measured pre-cache run. Stage timings still show roughly 7.5 seconds for payment/probing and 2.8–4.2 seconds for later command groups; large-state latency remains open. Forty related tests, the final seven duration tests (overlapping), and fresh engine types pass. The temporary sibling stress test is removed; its source and stage-timing artifacts remain in `output/grand-archive-readiness/tristan-stress-*`.

Coverage stays 3,377/4,544 with 1,167 untested. This closes the previously unverified combined functional case, not the production latency or hosted acceptance requirements.


### 2026-10-19 — Collection membership performance

Profiling the combined Tristan stress case exposed full object enumeration for single-object continuous-effect membership queries. Direct collections now begin with the requested object, preserving historical/bound collection paths, duplicate bindings, owner/controller intersections and virtual original-lineage objects. Four ownership tests compare each restricted result with filtering the full collection, including absent object IDs.

All 187 related engine tests pass across 34 files; fresh engine types also pass (`tristan-membership-types-confirmed.log`). The real 2,025-card payment and two-shadow chain passes in 20.50 seconds total (19.65 seconds test execution), versus the prior measured 30.30-second run. Payment/probing still takes about 7.6 seconds and later combat groups about 1–2.2 seconds; this is a local observation, not a production latency guarantee. Evidence: `tristan-membership-engine.log`, `tristan-stress-membership.log`, and `tristan-stress-timings-after-membership.json` under the readiness output directory. The temporary sibling test was removed, retaining its instrumented source in the output directory.

Coverage remains 3,377/4,544 with 1,167 untested. Full-catalog completion, remaining rules gaps and hosted acceptance remain open.


### 2026-10-19 — Full engine regression and Lorraine payment checkpoint

The full engine suite passes 1,295 tests across 217 files in 151.95 seconds. Three opt-in cases remain skipped: snapshot fuzz and two runtime benchmarks. The fresh rules audit still reports 302 implemented, three partial, and no stale units. Evidence: `post-tristan-full-engine.log` and `post-tristan-rules-complete.log`.

Actual Lorraine, Ascendant Wings activation now has both-actor regressions for the Ascendant gate supplied by actual Transcendental Rite, exact 2,024-card reserve payment, atomic underpayment rejection, restored generation decisions, zero/two repeated Training Sword choices, and atomic non-Sword/nonexistent catalog rejection. All seven card tests including existing lineage tests and fresh card types pass. Generate rules 1–3 and the printed ability support the generated-field and repeated-copy expectations. Evidence: `lorraine-ascendant-{payment,types}.log` in the readiness output directory.

The permanent attack-as-ally grant and complete player generation form are not certified by these cases. No a2 marker is added; coverage remains 3,377/4,544 with 1,167 untested. Hosted acceptance remains open.


### 2026-10-19 — Lorraine permanent Sword permission coverage

Actual Lorraine activation now has eight combat cases covering both actors, existing/generated Training Swords, current/later turns, snapshot restoration, real attack/rest/damage and rejection of power-one non-Sword weapons and Sword items. Two further cases prove dynamic scope: a Sword enters after the grant, a foreign-owned Sword is acquired, both attack, and transferring both away removes the grant on the receiving player’s turn even after the weapons awaken. Synthetic fixture actions provide the isolated reserve discount, moves and control transfers; the four real 2,024-card payment cases remain separate. Printed “Sword weapons you control” and “for the rest of the game,” together with Control and Ownership rules 5–8, support these boundaries.

All 17 card tests pass in 38.69 seconds. After correcting synthetic ability IDs to the required typed form, all 10 combat tests and fresh card types pass. Initial control fixture failures used object IDs where the harness expects card references; no runtime/compiler defect was found. Evidence: `lorraine-ascendant-{final,final-combat,final-types}.log` in the readiness output directory.

Ability 81gvGHkuVb-a2 is now recorded from payment, generation, persistence, combat and control evidence. Coverage is 3,378/4,544 with 1,166 untested and all 14 ability-free cards covered. The completion gate still fails (`lorraine-ascendant-coverage-{write,complete}.log`). Complete player generation forms, remaining rules gaps and hosted acceptance remain open.


### 2026-10-19 — Lorraine repeated-generation adapter evidence

Four actual-card adapter regressions use Lorraine and Transcendental Rite with an explicit synthetic reserve discount, restore the pending generation decision, inspect the native entity-allocation form and submit zero/37 repeated Training Swords for either seat. Both registered eligible Sword identities are offered; fractional counts reject. Generated cards have the expected field location, owner and controller. Reusing the successful submission rejects without changing state. The original two synthetic repeated-choice tests also pass: six tests total in `lorraine-repeated-adapter-final.log`. Fresh adapter types pass (`lorraine-repeated-adapter-types.log`). The initial failures were a test-harness drain stopping for another legal response, corrected by explicit public passes.

This verifies native catalog-count submission beyond the bot’s default numeric ceiling. It does not establish browser controls, hosted authentication/transport or the remaining declaration families. No runtime/protocol/UI change or additional coverage marker is required. Coverage remains 3,378/4,544, with 1,166 untested.


### 2026-10-19 — Chamberlain Toad recollection ability

Both actors test matching/nonmatching classes, own/opposing main/recollection windows, and awake/rested sources. Invalid class/timing and insufficient payment reject without publishing state changes. Valid two-reserve activation preserves rest until resolution, survives JSON restoration, wakes only the Toad and grants Taunt through the turn. Actual attack declarations must target the awake Toad before its champion; the keyword expires next turn. Blank synthetic champions isolate class matching; a synthetic item rests allies through public commands. Class Bonus rules 1–4 and Taunt rules 1–3 support the assertions.

All 34 tests (32 new activation cases plus two existing Floating Memory cases), fresh card types and diff checks pass. No runtime/compiler defect was found. Evidence: `chamberlain-toad-{tests,types}.log` in the readiness output directory. Ability vgu1C2Lw6e-a2 is now recorded; no other keyword coverage is inferred. Coverage is 3,379/4,544 with 1,165 untested and all 14 ability-free cards covered (`chamberlain-toad-coverage-write.log`). Full-catalog completion and hosted acceptance remain open.


### 2026-10-19 — Greater Boon of Detachment power ability

All three Pantheon actors target each player’s actual Intricate Longbow. Actual boon bestowal follows public champion materializations to base level two. Synthetic Ranger champions provide explicit weapon generation and Distant toggles. Tests reject face-down/non-Distant activation, invalid class/type/count targets, underpayment, repeat use and opposing-turn use. Successful three-reserve activation survives JSON restoration, adds exactly three power, expires at turn end and resets for the next own turn. Repeat and wrong-turn rejection retain enough hand cards; wrong-turn checks explicitly hold priority and Distant. The initial fixture’s insufficient remaining hand was corrected through normal draw turns before accepting activation-limit evidence. Distant rules 1–3 and the printed ability govern the boundaries.

All 21 tests (nine new actor/owner scenarios and 12 existing lock cases), fresh card types and diff checks pass. Evidence: `detachment-power-{final,types}.log` in the readiness output directory. No runtime/compiler defect was found. Ability MzGWQK0E2o-a3 is recorded; its independent unloaded-weapon permission is not inferred. Coverage is 3,380/4,544 with 1,164 untested and 14/14 ability-free cards covered (`detachment-power-coverage-write.log`). Full-catalog completion and hosted acceptance remain open.


### 2026-10-19 — Greater Boon of Detachment unloaded-weapon permission

Six real Pantheon cases cover every actor/opponent pair. Actual bestowal after public level materialization permits an unloaded Intricate Longbow. Before bestowal, the Bow rejects while a normal Sword succeeds from the same snapshot. After restored bestowal, a synthetic non-Ranger Bow and foreign weapon reject. A legal Bow attack removes one weapon durability and two barrier durability, while leaving the Bow unloaded. Opponents whose boons remain face-down cannot wield their unloaded Bows; turning the active boon face-down disables its permission on a later turn. Synthetic setup actions generate weapons and turn the boon face-down.

Functional Weapons rule 1.1 requires loaded Bows absent an exception; the printed boon provides that exception. Functional Domains / Siegeable rule 1.2.1 removes durability instead of marking damage, correcting the initial barrier assertion. No runtime/compiler defect was found. All 27 card tests, fresh card types and diff checks pass (`detachment-all-{tests,types}.log`); the six new cases also pass independently (`detachment-unloaded-final.log`).

Ability MzGWQK0E2o-a2 is now recorded. Coverage is 3,381/4,544 with 1,163 untested and 14/14 ability-free cards covered (`detachment-unloaded-coverage-write.log`). Full-catalog completion and hosted acceptance remain open.


### 2026-10-19 — Shizun of the Ash directional Spell ability

Both actors exercise Kongming/non-Kongming lineage, all four current directions, own/opposing allies and Spellshroud. North/South Kongming activations rest Shizun, banish exactly one owned fire card from graveyard and deal four damage after JSON-restored resolution. Invalid target counts/types and missing/duplicate/non-fire/foreign/wrong-zone payments reject atomically. A second eligible graveyard card cannot bypass the rested-source restriction. Abilities 17.1–17.2 and Spellshroud 1 require the “As a Spell” activation to reject Spellshroud targets.

The initial direction fixture incorrectly depended on Usurp the Winds’ Kongming bonus for non-Kongming scenarios. A synthetic public direction-choice ability now arranges each direction independently; the fixture still gains the actual Shifting Currents mastery. Synthetic ten-life allies isolate damage and shroud. No runtime/compiler defect was found. All 68 tests (64 new ability scenarios plus four existing entry-loot cases), fresh card types and diff checks pass (`shizun-spell-{final,types}.log`).

Ability pnDUy9jUbo-a2 is now recorded. Coverage is 3,382/4,544 with 1,162 untested and 14/14 ability-free cards covered (`shizun-spell-coverage-write.log`). Related Spell abilities, remaining rules/declaration gaps and hosted acceptance remain open.


### 2026-10-19 — Minister of Ceremony direction and slow-speed coverage

Both actors, Kongming/non-Kongming lineage, four current directions, own/opposing champions and allies, and Spellshroud controls exercise the real activated ability. Valid East activations rest Minister and deal exactly three damage to the chosen unit after JSON restoration. Invalid target cardinality/type and rested-source reuse reject atomically. Separate timing probes explicitly hold actor priority while East-facing and awake: own empty-stack main succeeds; opposing main, own recollection and own main with a pending response reject. Abilities 17, Spellshroud 1 and Timing and Permissions / Fast vs Slow 1.1–1.2 support these boundaries.

Synthetic damage recipients and direction-choice setup are shared with Shizun in `src/testing/activated-spell-fixtures.ts`; the actual mastery is retained. All 180 tests (112 Minister and 68 Shizun), fresh card types and diff checks pass (`minister-spell-{tests,types}.log`). No runtime/compiler defect was found. Ability 7gz0j8p4sx-a1 is now recorded. Coverage is 3,383/4,544, with 1,161 untested and 14/14 ability-free cards covered (`minister-spell-coverage-write.log`). Remaining declaration/rules gaps and hosted acceptance remain open.


### 2026-10-19 — Unbridled Flare’s two activated Spells

Both actors, own/opposing champions, either player’s turn, Spellshroud and source-destruction scenarios verify actual activations. Rest pays for one damage; rest plus exactly two owned fire cards banished from graveyard pays for two. Invalid target counts/types and missing/duplicate/wrong-count/non-fire/foreign/wrong-zone payments reject atomically. Eligible fire cards remain for rested-source probes, and actor priority is explicitly verified before attempting either ability again.

A synthetic fast destruction response resolves before damage. Tests assert source banishment, zero damage and one remaining stack item, then restore that intermediate snapshot and resolve the original ability for its full damage. Regalia rule 4 corrects the initial expected source destination; Abilities 14 and 17 and Spellshroud 1 provide the independence and Spell-targeting basis. No runtime/compiler defect was found. All 64 tests pass (`unbridled-flare-final.log`), and fresh card types pass (`unbridled-flare-types.log`).

Abilities hXERTZPM0w-a1 and hXERTZPM0w-a2 are recorded. Coverage is 3,385/4,544 with 1,159 untested and 14/14 ability-free cards covered (`unbridled-flare-coverage-write.log`). Full-catalog completion and hosted acceptance remain open.


### 2026-10-19 — Heart of the Frost resolution-state branching

Both actors, own/opposing allies, all awake/rested announcement-to-resolution transitions and Spellshroud controls exercise actual materialization and activation. Hindered entry rests the item, so the rest cost cannot be paid until the next wake. Activation banishes the source immediately. Synthetic untargeted rest/wake responses can change the target while the original ability remains pending; tests restore that intermediate state and prove the branch uses the target’s current state. Rested targets take two damage; awake targets are rested without damage. Invalid cardinality/non-ally/Spellshroud targeting and reuse of the spent source reject atomically.

Hindered 1, Abilities 14/17 and Spellshroud 1 support the boundaries. Synthetic ten-life allies isolate damage. All 32 tests, fresh card types and diff checks pass (`heart-frost-{tests,types}.log`). No runtime/compiler defect was found. Ability 7NlaXYtNM6-a2 is recorded; Hindered remains centrally covered. Coverage is 3,386/4,544 with 1,158 untested and 14/14 ability-free cards covered (`heart-frost-coverage-write.log`). Full-catalog completion and hosted acceptance remain open.


### 2026-10-19 — Unstable Fractal item cost boundaries

Both actors, class matches/mismatches, own/opposing targets, Spellshroud and six printed-cost fixtures cover the activated Spell. Memory zero and reserve zero/five succeed; memory one, reserve six and absent costs reject. Actual play enters rested with Hindered and cannot pay rest until awakened. Invalid target counts/types and underpayment reject without publishing cost changes. Successful activation pays three reserve and sacrifices the source before a restored resolution destroys only the selected item. Ordinary items reach graveyard; Regalia are banished. Class Bonus 1–4, Hindered 1, Abilities 14/17, Spellshroud 1 and Regalia 4 support these boundaries.

Synthetic blank champions and item costs isolate behavior. The initial unrelated-target assertion used a nonexistent card-reference property; it now reads authoritative game state. No runtime/compiler defect was found. All 96 tests, fresh card types and diff checks pass (`unstable-fractal-{final,types}.log`). Ability 2o82fwl22v-a3 is recorded; central keyword evidence remains separate. Coverage is 3,387/4,544 with 1,157 untested and 14/14 ability-free cards covered (`unstable-fractal-coverage-write.log`). Full-catalog completion and hosted acceptance remain open.


### 2026-10-19 — Lunar Conduit activation trigger and charge resolution

Both actors test actual Astra Sight and non-Astra card activation, own/opposing controllers, and field/banishment source locations. Restored charge triggers resolve before the activated card beneath them. The activated Spell matrix covers zero/one/three starting charges, counter additions/removals before resolution, own/opposing allies/champions, invalid targets and Spellshroud. Underpayment and rested reuse reject atomically; reserve payment and rest occur before resolution. After JSON restoration, damage uses the current counter count and removes one charge afterward, flooring at zero. Synthetic counter responses and blank champions isolate these boundaries.

All 94 tests and fresh card types pass (`lunar-conduit-{final,types}.log`). No runtime/compiler defect was found. Abilities 0yetaebjlw-a2 and -a3 are now recorded. Coverage is 3,389/4,544 with 1,155 untested and 14/14 ability-free cards covered (`lunar-conduit-coverage-write.log`). Full-catalog completion, remaining rules/declaration gaps and hosted acceptance remain open.


### 2026-10-19 — Single-choice repeat-permitted mode preview

The simulator adapter previously rejected any mode declaration carrying repeat permission, including authoritative maxima zero and one. Those declarations now use the ordinary option picker; genuinely repeated multi-picks remain explicitly unavailable. Synthetic trigger contract tests reproduce both failures before repair and verify restored preview, canonical selected mode IDs, authenticated submission, excessive-choice rejection, wrong actors, stale versions and replay rejection afterward. Game Terms / Modes 1.1 supplies announcement timing; engine rules and compiled card definitions are unchanged.

All 19 focused adapter tests across interaction preview and trigger declarations pass, as do adapter types and diff checks (`single-repeat-mode-{before,final,types}.log`). No catalog coverage or browser/hosted acceptance is inferred. Full-catalog coverage remains 3,389/4,544 with 1,155 untested; all remaining release blockers stay open.


### 2026-10-19 — Coiled Fatestone random entry and transformation

Forty-eight real-entry cases cover both actors, four seeds, empty/short/two-card/mixed hands, automatic random discard, fire-only replacement draws and exact snapshot restoration including RNG state. Payment cards, preexisting graveyard fire cards and opposing hands remain outside the discarded set. Sixteen activated cases use blank champions to isolate Guo Jia lineage and a synthetic public counter action for zero/one/two/four initial age. Actual activation pays reserve and rests before resolution; restoration preserves damage to both champions, age addition, removal of all age at three or more and source-only transformation. Fresh available payment and actor priority strengthen repeat rejection.

Game Terms / Discard 1 and 3, Transform 1–2, and Randomization / General Rules 1–3 are the local rule basis. No statistical fairness claim is made. Live Index retrieval returned HTTP 403; the committed catalog supplies printed text. No runtime/compiler defect was found. All 64 tests, fresh card types and diff checks pass (`coiled-{final-tests,types}.log`). Abilities ulh4lplwqe-a1 and -a2 are recorded; the transformed recovery restriction remains uncredited. Coverage is 3,391/4,544 with 1,153 untested and 14/14 ability-free cards covered (`coiled-coverage-write.log`). Remaining declarations, rules and hosted acceptance stay open.


### 2026-10-19 — Serpentine Judicator plural recovery prohibition

The printed plural prohibition compiled to singular opponent. Three actual Pantheon games reproduced recovery resolution failing with “opponent requires a declared player in multiplayer” (`judicator-pantheon-before-corrected.log`). The compiler now emits each-opponent, and the generated card is rebuilt. Each seat controls the real transformed source in turn; restoration preserves the prohibition against both opponents while the controller can recover. Synthetic setup generates/transforms the card, removes Pantheon Barriers before damage, and provides actual Potion of Healing activations. The earlier fixture errors are retained in separate logs and are not product-defect evidence.

Twenty-four additional two-player cases cover default/transformed faces, own/opposing recovery, source destruction before activation or in response, immediate Potion sacrifice and restoration before recovery. Game Terms / Recover 1–2 defines the removed champion damage; the actual plural printed restriction supplies the affected players. All 326 card/compiler tests, fresh card types and diff checks pass (`judicator-final-corrected.log`, `judicator-types.log`). Generation reproduces f95a2423483d4c3f2006e6072e0dd5fb551b969d1d6df4af081e6cbbed26028b (`judicator-generation-verify.log`). Ability emszllu6dm-a1 is recorded; coverage is 3,392/4,544 with 1,152 untested and 14/14 ability-free cards covered. Remaining declaration/rules gaps and hosted acceptance remain open.


### 2026-10-19 — Conditional opposing activation taxes

The generic opposing-tax parser consumed leading conditions as part of the activated-card description. Glorious Presence incorrectly required the activated card itself to be a Shenju ally; Quickstep Treads filtered for a distant champion and lost its own-turn/distant conditions. The compiler now parses leading conditions separately, retains Class Bonus and distinguishes advanced-element or water-element filters from an unrestricted card filter. Tax subjects use each-opponent, including Viridian Protective Trinket.

Public activations cover both seats, own/opposing activation, own/opposing turns, independent class/distant gates, Shenju support, element filters, exact payment and atomic underpayment rejection, and restored commands. Twenty-seven actual Pantheon cases rotate all source controllers and casters. Synthetic zero-cost spells and blank Shenju isolate the printed restrictions. Initial Glorious fixtures used a Human that merely references Shenju; initial Pantheon fixtures lacked enough hand cards. These fixture errors are distinguished from the baseline Quickstep behavior failures.

All 392 card/compiler tests, fresh card types and diff checks pass (`opposing-tax-final.log`, `opposing-tax-types-final.log`). Generated output reproduces e3f21c3ad8b57355fcbc3254b838d9dd50ccbddec169ed224cf3ecd4f41eb25e (`opposing-tax-generation-verify.log`). Abilities 5s2aumgjzn-a1, rZ6LEFqqIS-a2 and s3572j3oda-a1 are recorded. Coverage is 3,395/4,544 with 1,149 untested and 14/14 ability-free cards covered. The plural-opponent inventory records further review candidates, not blanket defect findings. Remaining declarations, partial rules and hosted acceptance are still open.


### 2026-10-19 — Divine Comedy multiplayer restrictions and damage

Three actual Pantheon games reproduce page one’s installed restriction breaking even the controller’s subsequent activation because the compiled singular opponent selector is ambiguous (`divine-pantheon-before.log`). The parity-restriction compiler and page-four plural champion collection now use each-opponent. Native tests rotate all three controller seats through all four actual Cascade activations, pay the later four-reserve costs, restore pending pages, verify even-cost prohibition against both opponents and odd-cost/controller exceptions, and prove expiry at the controller’s next turn. Page two destroys the setup ally and recovers four; page four removes the remaining two damage and deals 40 to each opposing champion. Synthetic setup grants the actual mastery, supplies cards/target/damage and removes Pantheon Barriers. No isolated-page substitute is used for this multiplayer progression.

An old compiler assertion expected the defective singular selector; its expectation is corrected. The isolated-page test comment now points to existing native coverage instead of incorrectly claiming native activation is unimplemented. All 258 scoped tests, card types and diff checks pass (`divine-pantheon-final-corrected.log`, `divine-pantheon-types.log`). Generation reproduces df5c67fc491c2423ce2f11005eeaab9113f4eccb3e9f4300a04aa1ae9b56aca0 (`divine-pantheon-generation-verify.log`). Coverage remains 3,395/4,544 with 1,149 untested and 14/14 ability-free cards covered; the existing Divine Comedy marker is not counted again. Remaining declaration/rules gaps and hosted acceptance remain open.


### 2026-10-19 — Event-relative opponent entry replacements in Pantheon

Twelve new actual Pantheon cases rotate Lunete and Saprotrophy through every controller seat, exercise controller/both-opponent entries, restore pending generation, and verify source departure stops new entry modifications without removing old rested states or wither counters. Saprotrophy also tests Diao Chan enabled/disabled. Synthetic champion actions generate the actual source and Woodland Squirrels and destroy the source; the real replacement definitions execute. All 49 new/existing focused tests and fresh card types pass (`opposing-entry-pantheon-final.log`, `opposing-entry-pantheon-types-final.log`). The initial type check found an unbranded test-only ID array; it now retains the inferred object-ID type. No product defect or new ability marker is claimed.

Event subject controllers use grandArchiveRelativePlayerMatches, where opponent compares the actual entrant controller against the source controller. This differs from direct plural player-set effects repaired earlier. The reviewed inventory records source evidence for Fount Seraphim’s same event-relative path, Consumption Ring’s relative turn condition and Facet’s expanded player-target list. Dream Fairy’s object-target filter instead reaches the singular player-set resolver and remains a public-reproduction candidate (`plural-opponent-review.json`). Full-catalog coverage remains 3,395/4,544, 1,149 untested; remaining declaration/rules gaps and hosted acceptance remain open.


### 2026-10-19 — Dream Fairy and multiplayer object-target candidates

Six real Pantheon actor/target-owner pairs reproduce Dream Fairy’s entry trigger failing before the announcement prompt because object candidate filters resolved opponent as a unique player. Object/card target filters now share resolveCandidatePlayers with player-target lists. Relative opponent/another-player/non-turn-player describe candidate sets; explicit or bound references retain ordinary player-set resolution. No global change to singular effect-player resolution is made. Triggered Abilities / General Rules 5.1 provides target-announcement timing.

Actual paid Dream Fairy activations and restored native previews prove exactly both opposing allies are candidates. Invalid cardinality, own objects and champions reject atomically. The selected ally reaches its owner’s memory, the other opponent’s ally remains, both opponents cannot activate that name, and controller/unrelated-card activations remain legal. After synthetic destruction of Dream Fairy and restoration, both opponents can activate that name again. Synthetic champions supply initial allies/cards and removal; the actual trigger/effects execute.

All six card cases, 21 related engine tests, fresh card/engine types and diff checks pass (`dream-fairy-{final,engine,card-types,engine-types}.log`); six original failures remain in dream-fairy-before.log. Ability UVAb8CmjtL-a2 is now recorded. Coverage is 3,396/4,544 with 1,148 untested and 14/14 ability-free cards covered. No compiler/generated definitions changed. Remaining declarations, partial rules and hosted acceptance remain open.


### 2026-10-19 — Opposing stack-item candidates in multiplayer

The catalog has two stack-item candidate sets filtered to opponent controllers: Acquiescing Rejection and Overpowering Defense. Twelve Acquiescing cases reproduce activation failure; three Overpowering cases reproduce resolution failure with the ambiguous singular opponent error. Stack-item controller filters now use the existing relative candidate-player resolver, matching the preceding player/object candidate repair. Singular player references in ordinary effects remain unchanged.

Actual Pantheon games rotate every controller and both possible selected opponents while own and opposing probe spells are pending. Acquiescing verifies target cardinality/ownership rejection, actual payment, restored optional choice by the selected controller, wrong-chooser rejection, two cards drawn by the reaction controller only when accepted, and selected-card banishment only when negated. Overpowering’s actual cast during a legal Guardian attack negates both opposing probes while allowing the own probe to resolve. Synthetic champions/probe actions isolate the results. The initial Overpowering fixture attempted a prohibited first-cycle attack; advancing normally fixes setup and exposes the actual resolution failure.

All 51 card tests, 32 focused engine tests, fresh card/engine types and diff checks pass (`stack-opponents-{final,engine,card-types,engine-types}.log`). Baselines are stack-opponents-before.log and overpowering-pantheon-before-corrected.log. Ability qwtprd5b5r-a2 is newly recorded; coverage is 3,397/4,544 with 1,147 untested and 14/14 ability-free cards covered. No compiler/generated definitions changed. Remaining declaration/rules gaps and hosted acceptance remain open.


### 2026-10-19 — Full engine verification after multiplayer candidate repairs

The full engine suite passes 1,295 tests across 217 files with three existing opt-in skips in two files (`post-multiplayer-full-engine.log`, 144.28 seconds). The fresh complete rules audit remains 302 implemented / three partial / zero stale (`post-multiplayer-rules-complete.log`, expected nonzero exit). Card Activation, Card Materialization and Link Shield remain partial; no audit status is promoted by suite success alone.

An expanded catalog scan, without requiring plural wording in printed text, records 114 opponent-bearing candidate nodes: 83 player, 28 object, two stack-item and one card (`opponent-candidate-followup.json`). The card occurrence uses a bound opponent in Charged Directive. The scan scopes source review and does not add coverage markers. Full-catalog coverage remains 3,397/4,544 with 1,147 untested and 14/14 ability-free cards covered. Hosted acceptance and release continuity remain unverified.


### 2026-10-19 — Fount Seraphim multiplayer Imbue replacement

Eighteen actual Pantheon cases rotate every controller, threshold/shortfall/declined Imbue, and source retained/destroyed after resolution. The real paid Fount activation and subsequent pending ally entries survive JSON restoration. Both opponents' allies enter rested throughout the current three-player turn cycle only after successful Imbue; own entries remain awake. Removing Fount does not end the specified-duration effect. New entries are awake by the controller's next main phase. Synthetic public setup/removal actions isolate the actual card effect. Rules basis: Keywords and Abilities / Imbue 1 and 7.2; Continuous Effects / General Rules 1–2.

All 21 card cases, fresh card types and diff checks pass (`fount-pantheon-final.log`, `fount-pantheon-types-final.log`). An initial test-only sequence tuple typing error was corrected. No runtime/compiler change was needed. Ability k4pjo6lVMO-a3 receives coverage; the separate Taunt keyword is not newly certified by these tests. Coverage is 3,398/4,544 with 1,146 untested and 14/14 ability-free cards covered. Remaining declarations, three partial rules units, release continuity and hosted acceptance remain open.


### 2026-10-19 — Repeated announcement modes in the adapter

The adapter now presents repeat-permitted multi-mode announcements as count allocations, using fresh native eligibility/bounds before expanding into mode IDs. The engine already canonicalizes modes into printed order (Playing Cards / Resolution, General Rule 2), preserving multiplicity. Restored synthetic trigger tests verify three identical selections, invalid counts, authenticated/stale/replay boundaries and three actual counter effects after restored resolution. Existing zero/one mode forms remain supported. All 26 focused adapter tests, adapter types and diff checks pass (`repeated-modes-final.log`, `repeated-modes-types.log`); the original unavailable-form regression is in repeated-modes-before.log.

A distinct native blocker remains: repeated modes containing target declarations collide in collectGrandArchiveModeTargets and fail with “Selected modes contain duplicate target declaration ids.” The adapter test preserves this boundary pending independent per-occurrence bindings. This checkpoint changes no engine rule, audit status, generated card or catalog coverage marker. Browser and hosted acceptance remain unverified.


### 2026-10-19 — Ineligible multi-card materialization continuation

Diana, Cursebreaker selecting Plated Bullet plus Turbulent Bullet without Wind reproduced an impossible mandatory materialization decision. Effect-granted materialization frames now distinguish definite ineligibility from unpayability and reassess at each instruction. Ineligible materializations are skipped with failed attempt tracking; the card stays in its prior zone and independent later instructions continue. Existing payment-shortfall handling remains distinct. Actual Diana cases cover both selection orders, restored payable announcements, the eligible Bullet entering, the ineligible Bullet staying in the material deck, and the granted attack wake-up. No new card marker is claimed.

Six card cases, eight focused engine cases, fresh card/engine types and diff checks pass (`diana-mixed-final.log`, `diana-mixed-engine-final.log`, `diana-mixed-{card-types,engine-types-final}.log`). The older missing-element preview fixture now asserts completion without materialization or payment rather than an unusable decision. Rules completion remains 302 implemented / three partial / zero stale; complex affordability and multi-card selection planning are not closed. Coverage remains 3,398/4,544, 1,146 untested. A separate catalog scan finds no current allowRepeat declaration; the repeated-target mode collision remains synthetic contract evidence only.


### 2026-10-19 — Tracked materialization outcomes and full regression

The full engine suite after the ineligible-materialization repair passes 1,295 tests across 217 files, with three existing opt-in skips (`post-diana-full-engine.log`, 176.15 seconds). Two additional tracked-outcome tests pass in the focused nine-test suite (`tracked-materialization-final.log`). They restore pending activations and successful materialization announcements/continuations and assert the actual conditional reward, independent later effect and final card destination. The ineligible path grants no success reward; both paths continue exactly once. Fresh engine types and diff checks pass. No runtime/generated behavior or catalog marker changes in this verification checkpoint; full release gates remain incomplete.


### 2026-10-19 — Ovation Guide's opponent-controlled materialization

Twenty-four actual Pantheon cases rotate every controller/target pair through acceptance, decline, ineligible level-up and fixed memory shortfall. Actual paid Guide entry, restored target announcement/materialization, self-target rejection, wrong-player rejection, payment ownership and delayed controller-only draw/Crowd's Favor are verified. Declined/impossible outcomes grant no reward and complete resolution. Synthetic champions/setup actions isolate affordability and level restrictions; the real card executes. The initial for-each-player setup used the wrong binding property and was corrected before validation.

All 24 card tests, fresh card types and diff checks pass (`ovation-final.log`, `ovation-types-final.log`). No runtime/compiler change was needed. R4IZe3rh4V-a1 receives coverage; totals are 3,399/4,544, 1,145 untested, 14/14 ability-free cards covered. This closes a tested optional opposing materialization path, not the remaining complete declaration/continuation audit or hosted acceptance.


### 2026-10-19 — Rosewinged Hollow graveyard activation

Ninety-six public-action cases cover both actors, independent Alice and element restrictions, actual Phantasmagoria present/absent, four/five/six initial haunt counters and eligible Specters present/absent. Actual payment and source banishment precede restored resolution; the counter goes only to the controller's mastery, and the threshold includes the newly added counter. Invalid resolution selections reject atomically, only the chosen Specter gains two power, and that gain expires by the next turn. No eligible ally completes without a blocked choice. Synthetic champion setup supplies the actual mastery and initial counters. Ambiguous duplicate-card test references were corrected before the final run.

All 96 card cases, fresh card types and diff checks pass (`hollow-final.log`, `hollow-types-final.log`). No runtime/compiler change was needed. Ability 6S1LLrBfBU-a1 is newly recorded; coverage is 3,400/4,544 with 1,144 untested and 14/14 ability-free cards covered. Existing partial rules/declaration/hosted release gaps remain open.


### 2026-10-19 — Link Shield sacrifice damage removal

Checkpoint: `October 2026 Link Shield sacrifice damage removal`.

Live checks of the [comprehensive keyword entry](https://rules.gatcg.com/glossary/keywords-and-abilities#link-shield) and [official PRD release notes](https://www.gatcg.com/article/asphodel-paradise-release-notes) confirm explicit temporary-damage removal for both destruction and sacrifice substitution. The engine previously cleared it only on destruction. The replacement now clears temporary damage on both paths while retaining the specific rule 2 sacrifice classification. This reconciles the damage instruction without claiming the overlapping broader destruction wording is unambiguous; the audit unit remains partial.

Four cases reproduced the omitted clear: two seats, sacrifice by effect and by cost. Twelve public-action cases now pass, including destruction and zero-temporary-damage controls. The actual AquaTech Shield links to a Giant Tortoise; public probe abilities deal temporary damage and add permanent damage counters. Restoration precedes replacement. Only the protected ally's temporary damage clears; permanent counters and another ally's damage remain. Cost replacement is observed before the paid effect. All 30 tests across four Link Shield suites and fresh engine types pass (`link-shield-damage-final.log`, `link-shield-damage-types-final.log`); initial test-only face-ID/class typing errors were corrected. Source review and baseline scope are retained in link-shield-live-review.json. No catalog marker or hosted acceptance is claimed.

### October 2026 printed-memory catalog scope and Gaia preview control

Card Activation 1.3.3, 1.8 and 1.9.2 distinguish alternate payment from the printed memory cost. The compiled registry scan finds 513 memory-cost faces, no card-resolution or ability-modifier definitions on those faces, and 15 Link faces. This is structural evidence only; external grants, acquired abilities, compiler omissions and cost changes remain outside that conclusion. Gaia's Blessing replaces its memory cost with zero reserve while requiring four Animal/Beast cards banished from the graveyard.

`src/commands/printed-memory-object-preview.test.ts` now verifies Gaia's native preview for both seats and both cost orders, invalid selections, no preview randomness/mutation, unchanged memory and restored execution. Together with printed-memory card previews, 17 tests pass; fresh engine types pass. The initial missing-order fixture error is not a runtime defect. No new catalog coverage credit or rules-completion claim. The general committed-payment continuation remains open. Evidence: `output/grand-archive-readiness/printed-memory-catalog-{scope.json,final.log,types-final.log}` at repository root.

### October 2026 contextual attack payment preview groundwork

The Hailfinch attack-rule test now previews its actual two-reserve declaration cost through the same sequential contextual-cost evaluator used by execution. It confirms payer identity despite the opposing rule source, missing and invalid selections, ready payment and no mutation. Attack proposal inspection occurs after ordinary attack legality and before payment; delegated-defender declarations return a decision earlier and are not covered by this hook. Four focused suites pass (28 tests), with engine types passing. Native player attack discovery/forms are still absent, so paid attacks remain a release blocker. No coverage marker or completed rules-unit claim.

### October 2026 native attack payment API

`commands/attack-payment-preview.ts` now quotes a concrete attack through canonical legality and contextual payment evaluation, independently of bot enumeration. Public tests use actual Hailfinch for both seats, choose the last pair from 30 payment cards, reject wrong actors/stale state/hidden targets/invalid payment and prove snapshot-restored execution. A synthetic random-memory tax verifies no precommit sampling and unchanged preview across random states. Four focused suites pass (27 tests), plus engine types. This does not provide native attack origins or target/weapon forms, and delegated defender continuations remain unavailable. No rules completion or catalog marker added.

### October 2026 native paid-attack adapter integration

The game adapter now discovers a Declare attack action independently of bot enumeration and recomputes canonical declaration/payment previews on submission. Actual Hailfinch tests cover both seats, 30 hand-payment candidates, restored state, actor/version/payment/duplicate-submission rejection and hidden-hand protection. Synthetic Cleave controls exercise the player declaration branch. Forty-eight adapter tests across five suites and adapter types pass. Candidate lists remain broad visible supersets; delegated-defender/random-payment continuations and browser usability validation are still open. No complete attack-rule or hosted acceptance claim.

- 2026-10-19: Local desktop native paid-attack UI verified with Woodland Squirrels attacking Hailfinch. Two explicitly selected reserve cards moved from hand to memory and combat reached the before-retaliation opportunity window. Native action ordering was repaired so board clicks reach this form; 12 focused adapter tests pass. This adds integration evidence, not catalog coverage or completion of a partial rules unit. See `output/grand-archive-readiness/paid-attack-browser.png` and `paid-attack-default-action.log` at repository root.

- 2026-10-19: Canonical participant-only attack preview now exposes Cleave and Multistrike to native target selection before payment. Attack Declaration General 1.1–1.2 and Declaring an Attack 2.1–2.4 are the rule basis. Eight adapter cases (both actors, ordinary/Cleave, with/without Multistrike), three engine preview cases, both type checks and one desktop paid-attack flow pass. This does not complete legal candidate discovery, delegated defenders, random-cost continuations or any partial audit unit. Evidence: repository-root `output/grand-archive-readiness/attack-declaration-shape-*.log` and `attack-declaration-shape-browser.png`.

- 2026-10-19: Delegated defender selection now precedes a persisted attacker-owned cost decision, following Attack Declaration, Declaring an Attack 2.3–2.5 and illegal-declaration reversal in 1.3. Untaxed declarations proceed directly; decline pays nothing and does not rest the attacker. Seven engine and ten adapter tests pass, including restored payment/decline, both actors, hidden-hand redaction, stale/wrong-actor rejection and payment outside bot enumeration. Native delegated discovery and browser/hosted proof remain open. Evidence: repository-root `output/grand-archive-readiness/delegated-payment-*.log`.

- 2026-10-19: Native delegated attack discovery now derives eligible opponents from canonical delegation rules; Cleave continues to supersede delegation (Attack Declaration General 1.1 and Declaring an Attack 2.3.1). Ten adapter and seven engine cases pass with both type checks, including all three adapter submission boundaries. Browser testing found empty zero-target steps and scalar defender-answer conversion defects; repaired with regressions, final browser replay pending. No additional catalog coverage or completed rules unit is claimed.

- 2026-10-19: Desktop browser verification completed both native delegated Hailfinch payment and explicit decline. A decline-only fallback was auto-submitting through the generic decision UI; it is now replaced by one native Pay/Decline decision with regression coverage. Ten adapter tests and types pass. Payment starts combat with exact selected reserve cards; decline preserves hand/memory and leaves no combat. See repository-root `output/grand-archive-readiness/delegated-attack-{paid,declined}-browser.png`. Hosted/mobile and random-cost continuation coverage remain open.

- 2026-10-19: Full post-delegation engine run: 1,317 pass, one stale Link Shield kernel assertion fails, three skip. Updated sacrifice replacement expectation from two temporary damage to zero, consistent with Link Shield rule 1 and the existing public-action repair. Kernel plus real-card Link Shield focused retry: 110 pass. Original run and retry retained separately in repository-root `output/grand-archive-readiness/post-delegation-full-engine.log` and `link-shield-kernel-expectation.log`. No runtime change or new coverage marker.

- 2026-10-19: Jinzhuo failed-Scavenge return repaired in compiler/card definition by binding the returned object before resting it. Thirty no-hit cases reproduced the defect, then 59 card/compiler cases pass, including both actors, Scavenge six-card boundaries, random-bottom membership, counter cap and restoration. Scavenge N rule 1 supplies search/hand/random-bottom behavior; the printed card supplies the rested return and cap. Reproducible generation and card types pass. Catalog coverage 3,401/4,544; rules remain 302 implemented, three partial, zero stale. Evidence in repository-root `output/grand-archive-readiness/jinzhuo-*.log`.

- 2026-10-19: Gate of Alterity chosen-class behavior repaired at the compiler/card definition: persist its choice and evaluate the lineage grant using Gate’s stored class. Inherited Effect rules 1–2 require the ability to function in lineage. Six public-action regressions plus compiler parity pass, including both actors and pending-choice snapshot restoration; seven related card suites total 330 passing tests. Card types and two-generation reproducibility pass. Catalog 3,402/4,544, 1,142 untested; rules remain 302 implemented and three partial. Evidence: repository-root `output/grand-archive-readiness/gate-*.log`.

- 2026-10-19: Everlonging Thorns: 22 public-action cases cover both actors, direction-dependent counter amounts with actual Empower 3, Kongming restriction, preserved visibility and next-materialization return, restored stack/return outcomes, and direction changes during response. Empower rules 1–2 and Preserve/Preserved rules 2–4 supply the behavior constraints. No product-code change needed. Card types pass; coverage 3,404/4,544 with 1,140 untested. Complete coverage remains red. Evidence: repository-root `output/grand-archive-readiness/everlonging-thorns-*.log`.

- 2026-10-19: Full engine rerun passes 1,318 tests with three skips, 220 passing files/two skipped (`post-source-audit-full-engine.log`). Separate adapter regression reproduces paid Starcalling origin omission with 30 reserve cards, while four-card control and direct runtime submission pass; adapter repair remains open (`starcall-payment-bounded-controls.log`). Catalog diagnostic narrows random declaration/payment unsupported paths; it is not rules certification. Coverage remains 3,404/4,544 and three rules units partial.

- 2026-10-19: Native Starcalling origin discovery and read-only preview now bypass bot payment enumeration at the engine boundary, retaining the pending Glimpse, explicit bottom order and shared Aethercalling load checks. Starcalling rules 1–6 apply. Eight public-action cases cover both actors, four/30-card hands, loads, restoration and rejection boundaries; 31 focused regression tests and engine types pass. Adapter integration remains outstanding and its large-hand regression is still failing. Evidence: `starcall-native-{engine-final,origins,engine-types-final}.log` in repository-root `output/grand-archive-readiness`.

### 19 October 2026 — native Starcall adapter integration

Glimpse now supplies a native sequential player form for source selection, Aethercalling loads,
exact bottom ordering and canonical declaration/payment previews. Both-player four/30-card-hand
adapter cases cover the final reserve pair and real Constellation's Blessing loads into Seeker's
Aetherwing; chooser-only art and ordinary reorder privacy are retained. Eleven adapter cases,
eleven existing interaction-preview dispatcher cases, twelve focused engine cases and both package
type checks pass. Local browser evidence verifies a free Starcall reaches the Effects Stack;
the duplicate “Pay 0 reserve” labels remain a presentation gap. Paid/load browser acceptance and
hosted acceptance remain open. This does not close the three partial rules units or the 1,140
untested catalog abilities. Evidence: `output/grand-archive-readiness/starcall-native-adapter.log`,
`starcall-adapter-dispatch-regression.log`, `starcall-native-engine-integration.log`, and
`starcall-native-browser.png` at the repository root.

### 19 October 2026 — distinguish alternative Starcall costs

Canonical alternative-activation payment inspection now passes cost provenance into preview
options. The normal zero Starcalling cost and Arisanna's once-per-turn zero replacement remain
separate choices with meaningful labels; no payment or occurrence semantics were changed.
Both choices pass adapter submission regressions (13 adapter tests total); twelve focused engine
tests and both package type checks pass. Browser inspection confirms distinct labels and a
successful Arisanna replacement submission. Evidence is in the root readiness directory under
`starcall-cost-labels*`. Paid/load browser acceptance and the full-catalog release gates remain open.

### 19 October 2026 — Arisanna replacement usage accounting

Real Astra Sight sequences exposed a repeatable Arisanna once-per-turn replacement. Selected
card-activation replacement costs now commit limit usage through the existing event/snapshot
mechanism, and cost-rule discovery rejects exhausted allowances. Ordinary zero Starcalling
preserves the allowance. Eight card tests cover both actors, snapshot restore, read-only previews,
and next-turn renewal; 34 nearby engine tests and engine/cards types pass. Original failing and
final passing evidence: root readiness `arisanna-allowance-repro.log`,
`arisanna-allowance-final.log`, and `arisanna-allowance-engine.log`. This repairs the printed
Arisanna limit without claiming the remaining rules or full-catalog gates are complete.

### 19 October 2026 — resolved additive class copying

Materialize the Soul's generated ability now adds copied classes without erasing existing classes.
Resolved additive copying captures literal characteristic additions, while static additive copies
remain derived. Both-player real-card tests preserve the original class through snapshot restore
and do not follow the opponent's later Gate of Alterity class gain. Three card/parity and nine
continuous-effect regression cases pass; generated output is reproducible at
`a987164fd642dcdb5271d6218459b8353207122cc55d0440778fc0610aa63aeb`. Evidence:
root readiness `materialize-soul-class-*`. This does not yet certify the card's private inspection,
materialization, or discount branches. No full ability coverage marker was added.

### 19 October 2026 — Materialize the Soul behavior coverage

Twenty-seven passing public-action/parity cases now cover both card abilities: both actors,
champion targeting, additive class capture, restoration, later source-class changes, optional
opponent-regalia selection, element waiver, correct payer/ownership/control, private-source
projection, and Merlin/Sheen discount thresholds. Both ability markers are recorded; cards types
pass. The catalog is now 3,406/4,544 covered with 1,138 untested and all 14 ability-free cards
covered. The rules gate remains 302 implemented, three partial, zero stale. See root readiness
`materialize-soul-complete.log`, `materialize-soul-complete-types.log`, and
`materialize-soul-coverage-write.log`. Engine proof does not establish hosted acceptance.

### 19 October 2026 — conditional activated-card coverage

Gencode Womb and Auspicious Manifestation's hand ability add two recorded ability proofs.
Thirty-six public-action tests pass across both players, with cards types passing after the
fixture zone lookups were corrected to use the harness's typed player IDs. Coverage includes
cost-before-resolution ordering, lineage restrictions, snapshot restoration, conditional
Elysian presence at resolution, top-card drawing, and the inclusive five-quest-counter boundary.
Rules basis: Activated Abilities rules 1–2 and Drawing Cards rule 1, plus printed conditions.
No production behavior changed. Catalog coverage is 3,408/4,544, with 1,136 untested abilities;
all 14 ability-free cards remain covered. Rules completion remains three partial and zero stale.
Evidence: root readiness `activated-card-final.log`, `auspicious-manifestation-types.log`,
`activated-card-coverage-complete.log`, and `activated-card-rules-complete.log`.
These local proofs do not establish browser or hosted acceptance.

### 19 October 2026 — Fatestone of Heaven transformation activation

Thirty-eight new activation cases pass; the full card file has 128 passing tests and cards types
pass. Both actors cover lineage, reserve payment entering memory before the reveal, the inclusive
three-Luxem threshold, controller-only reveal scope, occupied-stack rejection, snapshot restore,
failed-transformation allowance consumption and next-turn renewal. No engine change was needed.
Rules basis: Activated Abilities rules 1–2 and Timing and Permissions, Fast vs Slow rule 1,
plus the printed reveal/transform condition and once-per-turn restriction.
Coverage is 3,409/4,544 with 1,135 untested; the complete catalog gate remains red.
Evidence: root readiness `fatestone-heaven-final.log`, `fatestone-heaven-types.log`,
`fatestone-heaven-coverage.log`, and `fatestone-heaven-complete.log`.

### 19 October 2026 — Craggy Fatestone activation and materialization boundaries

Fifty passing public-action tests and cards types cover the buff trigger, restricted rest-to-transform
activation, and transformed opponent materialization prohibition. Both actors distinguish own versus
opponent materializations and zero versus one printed memory cost. Transformation checks include
0/1/2/3 buffs, lineage, rested state, cost-before-resolution ordering, snapshot restoration, object
identity/counter preservation, and loss of counters after legal activation. Rules basis: Activated
Abilities rules 1–2 and Double-faced Cards rules 2, 4, and 9, plus printed restrictions.
No engine change was required. Catalog coverage is 3,412/4,544 with 1,132 untested; completion
remains red. Evidence: root readiness `craggy-fatestone-expanded.log`, `craggy-fatestone-types.log`,
`craggy-fatestone-coverage.log`, and `craggy-fatestone-complete.log`.

### 19 October 2026 — Gildas shield activation

Thirty-two new cases bring Gildas's file to 33 passing tests; cards types pass. Both actors cover
Mordred and other-Fairy discount boundaries, reserve/rest costs, unit targeting, shield depletion
across spell and combat damage, restoration before/after partial use, and unused end-of-turn expiry.
Rules basis: Damage Prevention rules 4–6 and Activated Abilities rules 1–2, plus printed restrictions.
The combat tests required a harness card reference correction; no engine change was needed.
Coverage is 3,413/4,544 with 1,131 untested. Evidence: root readiness `gildas-final.log`,
`gildas-types.log`, `gildas-coverage.log`, and `gildas-complete.log`. Full release remains unproven.

### 19 October 2026 — Idle Fatestone reveal and parity boundaries

Twenty-four new activation cases bring the card file to 44 passing tests; cards types pass.
Both actors cover lineage, exact reserve/rest costs and rollback, zero/one/four cost parity,
restored pending resolution, and drawing the original top card in response. Reveal selects the
current top card without moving it; even cards add a buff and odd cards transform the source.
Rules basis: Activated Abilities rules 1–2, Double-faced Cards rules 2 and 9, and printed parity.
No engine change was needed. Coverage is 3,414/4,544 with 1,130 untested; the complete gate
remains red. Evidence: root readiness `idle-fatestone.log`, `idle-fatestone-types.log`,
`idle-fatestone-coverage.log`, and `idle-fatestone-complete.log`.

### 19 October 2026 — Alchemist's Cauldron permanent permission

Eighteen passing public-action tests and cards types cover Arisanna restrictions, reserve payment,
source banishment, two awake owned Herbs, restored resolution, and a permanent controller-only
non-advanced Potion element waiver. Later-turn cases retain the waiver while advanced Potions
and non-Potions remain illegal. Fire/Water/Wind reserve activations and brewing with the actual
gathered Herbs pass; costs remain enforced. Rules basis: Gather rules 1–3, Activated Abilities
rules 1–2, and Continuous Effects, Syntax of Continuous Effects rule 1.b.ii, plus printed scope.
No engine change was needed. Coverage is 3,415/4,544 with 1,129 untested; complete coverage
remains red. Evidence: root readiness `alchemists-cauldron-final.log`,
`alchemists-cauldron-types.log`, `alchemists-cauldron-coverage.log`, and
`alchemists-cauldron-complete.log`. Hosted acceptance is not established by these local tests.

### 19 October 2026 — Enthralling Chime spell control transfer

Fifty-four public-action tests and cards types pass. Both actors cover lineage, reserve payment,
banishment, own/opponent targets at the wither threshold, Spellshroud, restored resolution,
retained ownership/counters, and controller-based viewer projection. Target counter removal,
bounce, and newly granted Spellshroud prevent transfer without refunding costs. Initial storage
assertions were corrected to inspect the viewer projection; no engine change was required.
Rules basis: Activated Abilities rules 1–2, Objects and Targeting, and Spellshroud rules 1–2.
Coverage is 3,416/4,544 with 1,128 untested. Evidence: root readiness `enthralling-chime-final.log`,
`enthralling-chime-types.log`, `enthralling-chime-coverage.log`, and `enthralling-chime-complete.log`.
Full catalog completion and hosted acceptance remain open.

### 19 October 2026 — Mantle generation and next compiler mismatch

Eight new generation cases bring Mantle of the Abyss's file to 14 passing tests; cards types pass.
Both actors verify Alice, reserve payment, immediate banishment, restored generation of a distinct
non-token Rile the Abyss into memory, unchanged existing copies/deck, and persistence through
restoration and next-turn return to hand. Rules basis: Generate rules 1–3 and Activated Abilities
rules 1–2, plus the printed destination. Coverage is 3,417/4,544 with 1,127 untested.
Evidence: root readiness `mantle-generation.log`, `mantle-generation-types.log`,
`mantle-generation-coverage.log`, and `mantle-generation-complete.log`.

The next catalog audit identified Regulus Blitz a1 as a printed/generated mismatch: the generated
card-resolution effect asks for a floating-memory hand banishment and contains no negate operation,
whereas the printed activated paragraph pays a graveyard banishment to tax/negate opposing card
activations. Runtime reproduction and compiler repair remain outstanding; no coverage is claimed.

### 19 October 2026 — Regulus Blitz runtime/compiler repair

The first paragraph previously compiled as card-resolution and crashed with the unavailable
`event recipient controller` context. It now compiles as an intent-only activated ability with a
floating-memory graveyard banishment cost and separate two-reserve taxes for all opposing card
activations. Unpaid activations are negated. Seventeen card/parity tests, 235 compiler regressions,
and cards types pass. Tests cover both actors, lineage/zone/cost restrictions, mixed pay/decline
across two activations, own-spell exclusion, incomplete selections, and restored payment decisions.
Rules basis: Activated Abilities rules 1–2, 5, and 8, plus the printed tax/negation wording.
Two-generation reproducibility passes at
`3a9f58ece3760ad2975eaffb6d55748396c72a2895dc760508b6c53be0aea586`.
Coverage is 3,418/4,544 with 1,126 untested; rules remain 302 implemented, three partial, zero stale.
Evidence: root readiness `regulus-repro.log`, `regulus-final.log`, `regulus-types.log`,
`regulus-compiler-regression.log`, `regulus-verify.log`, and `regulus-rules-complete.log`.
The separate hand ability and hosted acceptance remain unverified.

### 19 October 2026 — Regulus Blitz no-rest payment and discovery repair

The rest-attacker cost component is now checked by shared attacker discovery/admission and omitted
from preview/committed payment when waived. Occurrence tracking includes its cost-component context;
the compiler scopes the waiver to its controller. Thirty-seven card tests and 30 focused engine
regressions pass, with cards/engine types. Coverage includes Command exclusion, one-use consumption,
turn expiry, opponent isolation, already-rested attackers and non-mutating ready previews.
Rules basis: Activated Abilities rules 1–2 and printed next non-Command Attack/rest-cost exception.
Both card abilities now have recorded behavior coverage. Generation reproduces at
`152b1357bdd8372f71bc24377f3cefea67c0493bfc8eafff3aece25120968d23`.
Catalog is 3,419/4,544 covered with 1,125 untested. Evidence: root readiness
`regulus-rest-repro.log`, `regulus-rest-final.log`, `regulus-rest-engine.log`,
`regulus-rest-card-types.log`, `regulus-rest-engine-types.log`, and `regulus-rest-verify.log`.
Full release and hosted acceptance remain open.

### 19 October 2026 — Decaying Reproach and Windspire Crest coverage

Decaying Reproach's hand ability adds 16 cases (36 total passing), covering lineage, payment and
discard before resolution, restored draw into memory, and recovery boundaries without affecting
the opponent. Windspire Crest adds 32 cases (34 total passing), covering glimmer/rest/reserve
costs and restored controlled-ally selection with invalid choices rejected atomically. Both actors
are exercised and cards types pass; no production change was needed. Rules basis: Activated
Abilities rules 1–2, Drawing Cards rule 1, and the printed costs/effects.
Catalog is 3,421/4,544 covered with 1,123 untested. Evidence: root readiness
`decaying-reproach.log`, `decaying-reproach-types.log`, `windspire-crest.log`,
`windspire-crest-types.log`, and `windspire-crest-complete.log`.

Post-Regulus full engine verification: 1,326 tests passed and three skipped; 221 files passed
and two skipped, 136.03 seconds (`post-regulus-full-engine.log`). This includes shared activation
rest-waiver and occurrence changes plus earlier additive class-copy behavior. Full card-catalog
coverage and hosted acceptance remain separate, incomplete requirements.

### 19 October 2026 — Ticket to the Afterlife recovery

Thirty-two new recovery cases bring the file to 53 passing tests; cards types pass. Both actors
exercise Alice, recovery boundaries, Specter ally/action graveyard fuel, invalid selection rollback,
rest/reserve/banishment before resolution, restoration, opponent isolation and rested-source rejection.
Existing cases retain exact reserve-cost checks. Rules basis: Activated Abilities rules 1–2 and
printed Specter graveyard cost/recovery. No engine change was needed. Coverage is 3,422/4,544
with 1,122 untested. Evidence: root readiness `ticket-recovery.log`, `ticket-recovery-types.log`,
`ticket-recovery-coverage.log`, and `ticket-recovery-complete.log`. Release gates remain open.


### 19 October 2026 — Fluvial Fatestone and Staff of Blossoming Will

Both card files pass 33 tests, including 24 new activated-ability cases; cards types pass.
Fluvial covers lineage, payment/rest, short decks, restoration and same-object transformation.
Staff covers lineage, either player as recipient, invalid targets, payment/rest, restoration and
summoned token ownership/control. Rules basis: Activated Abilities rules 1–2; Double-faced Cards
rule 9 (transforming preserves the object). No engine change was needed. Coverage is 3,424/4,544,
with 1,120 untested. Evidence: root readiness `fluvial-staff-final.log`,
`blossoming-staff-types.log`, `blossoming-staff-coverage.log`, `blossoming-staff-complete.log`.
Full-catalog, partial-rule and hosted acceptance requirements remain open.


### 19 October 2026 — Endura, Reimagined activated spell

112 card cases and cards types pass. Both players cover Rai restrictions, 0/2/3/6 enlighten,
combined cost rollback, rest reuse, optional unit targeting, Spellshroud for either controller,
restored resolution, champion/ally damage storage and top-card drawing without a target.
Rules basis: Activated Abilities rules 1–2, Spellshroud rule 1, Damage rule 12. Initial failures
were fixture assertions, not engine defects. No production change was needed. Coverage is
3,425/4,544, with 1,119 untested. Evidence: root readiness `endura-final.log`, `endura-types.log`,
`endura-coverage.log`, `endura-complete.log`. Partial rules and hosted acceptance remain open.


### 19 October 2026 — Fatestone of Unrelenting transform/wake repair

Both-player reproductions showed the transformed card incorrectly remaining rested. The compiler's
sentence splitter interpreted “wake it up” as an unbound target. Source-transform/wake sequences
now keep the named source for both operations. Nine card/parity tests and 235 compiler regressions
pass; cards types and two-generation verification pass. Rules basis: Transform rules 1–2,
Wake Up rule 1, Double-faced Cards rule 9 and the printed sequential instruction.
Coverage is 3,426/4,544 with 1,118 untested. Evidence: root readiness `unrelenting-repro.log`,
`unrelenting-final.log`, `unrelenting-types.log`, `unrelenting-verify.log`,
`unrelenting-coverage.log`, `unrelenting-complete.log`. Generated hash:
`5786e014a04a62c85e9bb03aa4c957251af2daae032a03aafafb49557621f08e`.
Full-catalog, partial rules and hosted acceptance requirements remain open.


### 19 October 2026 — Manxome Armoire duplicate choice repair

Eight regressions reproduced an extra replacement-omen selection. The compiler now consumes the
already selected hand card using bound banishment and binds the moved result for the omen counter.
25 card/parity tests and 235 compiler regressions pass, with cards types and generated verification.
Both actors cover lineage, 0/1/2 omens, invalid selection rollback, both restore boundaries, the
returned card as replacement, other replacements and untouched opposing/unselected omens.
Rules basis: Activated Abilities rules 1–2, Counters rule 5, and printed sequential choices.
Coverage is 3,427/4,544, with 1,117 untested. Evidence: root readiness `armoire-repro.log`,
`armoire-final.log`, `armoire-types.log`, `armoire-verify.log`, `armoire-coverage.log`,
`armoire-complete.log`. Generated hash:
`f07c2056ddce1d2938992a42aea3b5c8bd0082ed8d8d05d35504933aa3b74584`.
Full catalog, partial rules and hosted acceptance remain open.


### 19 October 2026 — Ombreux Chevalier duplicate choice repair

Sixteen public-action cases reproduced a second replacement-omen choice after selecting a hand
card. The compiler now consumes that bound selection directly and binds the moved result for
its omen counter. 25 Chevalier tests, 25 Manxome Armoire tests and 235 compiler regressions pass;
cards types and generated reproducibility pass. Cases cover both actors/classes, 0/1/2 omens,
invalid selections, restoring both choices and same/different-card replacement. Existing reflexive
timing representation is unchanged. Rules basis: printed ordered choices and Counters rule 5.
Coverage is 3,428/4,544 with 1,116 untested. Evidence: root readiness `chevalier-repro.log`,
`chevalier-final.log`, `chevalier-types.log`, `chevalier-verify.log`, `chevalier-coverage.log`,
`chevalier-complete.log`. Generated hash:
`1a305f0c74d992d9dd8f5291fe216983183bc5350cf500899dc324ed4ef0fa74`.
Full-catalog, partial-rule and hosted acceptance remain open.


### 19 October 2026 — Scepter of Fascination and Fan of Seven Debts

Scepter has 34 passing tests for lineage, awake/rested champions/items, additive glimmer,
banishment timing, restoration and opponent isolation. Fan has 28 passing tests covering all
12 direction transitions for both actors, same-direction rejection, lineage, banishment timing,
restoration and opposing-current isolation. Cards types pass; no production changes were needed.
Rules basis: Activated Abilities rules 1–2; Wake Up rule 1; Counters rule 4; Shifting Currents
rule 2. Coverage is 3,430/4,544 with 1,114 untested. Evidence: root readiness
`scepter-fascination.log`, `scepter-fascination-types.log`, `fan-seven-debts.log`,
`fan-seven-debts-types.log`, `fan-seven-debts-coverage.log`, `fan-seven-debts-complete.log`.
Full-catalog, partial-rule and hosted acceptance remain open.


### 19 October 2026 — Genbu resolved life bonus

The compiler emitted a live water-graveyard count in Genbu's lasting life modifier despite
already declaring derived X. It now references the X captured by the resolution frame. Both-player
regressions preserve the bonus after removing water cards, count response mills at resolution,
expire at turn end and renew the once-per-turn allowance on an opposing turn. Face/lineage and
exact-payment boundaries are covered. The response fixture explicitly preserves deck order.
92 card/parity tests plus 235 compiler tests pass; cards types and generated verification pass.
Rules basis: printed resolved X/this-turn duration, Continuous Effects and Activated Abilities 1–2.
Coverage is 3,431/4,544, with 1,113 untested. Evidence: root readiness `genbu-repro.log`,
`genbu-final.log`, `genbu-types.log`, `genbu-verify.log`, `genbu-coverage.log`, `genbu-complete.log`.
Generated hash: `da43f86e4e37a95c8dc1adf245e7e1bcee03ef4b51f3d065d5726d402961a29e`.
Full-catalog, partial rules and hosted acceptance remain open.


### 19 October 2026 — Bise Blade suppression and distinct-cost discount

52 card tests and cards types pass. 48 new cases cover both actors, Ciel restrictions,
marked/unmarked banishment cards, distinct/duplicate reserve costs, reductions through zero,
exact payment rollback, suppression at resolution, two restore boundaries, delayed return
under owner control and entry-triggered servant generation. Synthetic omen cards isolate cost
boundaries. No engine changes were needed. Rules basis: Costs rule 8, Suppress rules 1–2,
and Activated Abilities rules 1–2. Coverage is 3,432/4,544 with 1,112 untested.
Evidence: root readiness `bise-blade-final.log`, `bise-blade-types.log`,
`bise-blade-coverage.log`, `bise-blade-complete.log`. Release gates remain open.


### 19 October 2026 — Gearstride Gloves next-Reaction discount

26 card tests and cards types pass. Both actors cover class and levels 1/2/3, immediate
banishment, restoration, opposing Reactions and own non-Reactions not consuming the discount,
first-use-only reduction to zero, consumed-state restoration and unused turn expiry. Real
Cry for Help and Idle Thoughts exercise the activation paths. Initial failures were an unanswered
ordering choice in the fixture; no engine change was needed. Rules basis: printed class/level,
next-Reaction and this-turn restrictions; Activated Abilities rules 1–2; Costs rule 8.
Coverage is 3,433/4,544 with 1,111 untested. Evidence: root readiness `gearstride-final.log`,
`gearstride-types.log`, `gearstride-coverage.log`, `gearstride-complete.log`.
Full-catalog, partial rules and hosted acceptance remain open.


### 19 October 2026 — Charged Manaplate damage-history threshold

40 card tests and cards types pass. Both actors cover class, 0/3/4/5 damage, cumulative 2+2,
healing after damage, previous-turn damage, wrong recipients and partial prevention. Restored
history retains the correct threshold; source banishment precedes a restored exact top-card draw.
No engine change was needed. Rules basis: Damage Prevention rule 1, Activated Abilities rules 1–2,
and the printed this-turn damage requirement. Coverage is 3,434/4,544 with 1,110 untested.
Evidence: root readiness `manaplate-final.log`, `manaplate-types.log`, `manaplate-coverage.log`,
`manaplate-complete.log`. Full-catalog, partial rules and hosted acceptance remain open.


### 19 October 2026 — Wind Surge Emitter activation-history discount

48 card tests and cards types pass. Both actors cover class restrictions, own/opposing allies,
invalid targets, exact reserve/rest payment, resolved/pending own Aenean Ward activations,
opponent/prior-turn exclusions, source reuse rejection, restore and response-time target
invalidation by a buff counter. No production change was needed. Rules basis: Activated Abilities
rules 1–2, target legality at resolution and printed activation-history/target restrictions.
Coverage is 3,435/4,544 with 1,109 untested. Evidence: root readiness `wind-emitter-final.log`,
`wind-emitter-types.log`, `wind-emitter-coverage.log`, `wind-emitter-complete.log`.
Full-catalog, partial rules and hosted acceptance remain open.


### 19 October 2026 — Merlin, Surreal Figment

96 card tests and cards types pass for both abilities. Sacrifice cases cover element/Sheen
restrictions, missing mastery, Sheen 23/24/25, all unit categories, invalid selections, upfront
sacrifice, restoration and self-target fizzle preventing the wake instruction. Attack cases cover
Merlin lineage, targeted sheen before combat damage, invalid announcements and restoration.
No production change was needed. Rules basis: Activated Abilities 1–2, triggered targeting,
Checking Resolution rule 1.2, and printed element/Sheen restrictions.
Coverage is 3,437/4,544 with 1,107 untested. Evidence: root readiness `merlin-figment-final.log`,
`merlin-figment-types.log`, `merlin-figment-coverage.log`, `merlin-figment-complete.log`.
Full-catalog, partial rules and hosted acceptance remain open.


### 19 October 2026 — Corhazi Outlook prohibition and Glimpse

50 tests and cards types pass. Both actors cover class/turn restrictions, preparation 0/1/2,
payment timing, permitted pre-resolution opponent response, Glimpse top/bottom choices and
invalid selection rollback. Restoration preserves Glimpse and the prohibition; opponent card
activations fail while activated abilities and own cards remain permitted. Next-turn activation
confirms expiry. No engine change was needed. Rules basis: Activated Abilities rules 1–2,
Glimpse rule 2 and the printed this-turn restriction. Coverage is 3,438/4,544 with 1,106 untested.
Evidence: root readiness `corhazi-outlook.log`, `corhazi-outlook-types.log`,
`corhazi-outlook-coverage.log`, `corhazi-outlook-complete.log`. Release gates remain open.


### 19 October 2026 — Voltaic Sphere damage and graveyard discount

18 card tests and cards types pass. Both actors cover hand-zone rejection, class restriction,
source banishment, restored reduction, opponent/non-arcane exclusion, first-use consumption,
turn expiry and zero-cost Power Overwhelming consuming the allowance. Damage cases cover
own/opposing champions for three and allies for five, with other units unchanged. No production
change was needed. Rules basis: Activated Abilities 1–2, Costs rule 8, and printed target/zone/
next-Spell restrictions. Coverage is 3,440/4,544 with 1,104 untested. Evidence: root readiness
`voltaic-sphere-final.log`, `voltaic-sphere-types.log`, `voltaic-sphere-coverage.log`,
`voltaic-sphere-complete.log`. Full-catalog, partial rules and hosted acceptance remain open.

### 19 October 2026 — Arrest Lightning linked counters

Reproduced missing counters on one/two linked objects for both players, then repaired the generic targeted-counter compiler to retain the linked-object suffix. Regeneration also repairs Fulgurite Coordinator and Induction Strike. Rules basis: Activated Abilities general rules 1–2 (targets/costs before stack resolution), and Link 1–4, 6 (targeted linking, link lifetime, multiple attachments).

Validation: 36 card/parity tests and 235 compiler regressions pass (`arrest-lightning-final.log`); cards types pass (`arrest-lightning-types.log`). Actual Ionizer activations establish links. Cases cover class/element gating, illegal target/payment atomicity, graveyard-only activation, paid source banishment, target/attachment counters and pending/resolved save restoration. Two-generation verification passes with hash `32e8d52007ab1609395da111f8ac1f6cc2839f4280c7de7f2720abc0c09e9589` (`arrest-lightning-verify.log`). Logs are under root `output/grand-archive-readiness/`.

Coverage is 3,441/4,544 abilities with 1,103 untested and 14/14 ability-free cards covered (`arrest-lightning-coverage.log`). The full-catalog gate remains red (`arrest-lightning-complete.log`). Parity checks for the other two repaired cards do not establish their independent behavior coverage. Partial rule units and hosted acceptance remain open; this checkpoint does not establish production readiness.

### 19 October 2026 — Linked-counter family behavior coverage

Extended the previous compiler repair with actual Fulgurite Coordinator and Induction Strike activations through a shared public-action helper. Independent class/element restrictions, exact reserve payment, graveyard-only activation, invalid target/payment rollback, paid banishment and save restoration now run against all three sources. CookTech Apron cases prove that both own and opposing non-arcane attachments receive counters, while another host and its attachment do not. Rules basis remains Activated Abilities 1–2 and Link 1–4, 6.

All 94 card/parity tests pass, and cards types pass (`linked-counter-family.log`, `linked-counter-family-types.log` under root `output/grand-archive-readiness/`). No additional production changes. Coverage is 3,443/4,544, with 1,101 untested and all 14 ability-free cards covered (`linked-counter-family-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Seaside Rangefinder graveyard ability

Added 64 public-action scenarios across both actors, independent class/element restrictions, own/opposing ally/champion targets, and already-distant units. Invalid target/payment attempts leave state unchanged; graveyard activation pays two reserve and banishes the source before resolution. Restored resolution affects only the chosen unit; restored distant state expires at the end of its controller's turn, including when that is the opposing player's later turn. Rules basis: Activated Abilities 1–2 and Game Terms, Distant 1–3.

All 68 card tests and cards types pass (`seaside-rangefinder.log`, `seaside-rangefinder-types.log` in root `output/grand-archive-readiness/`). No production change. Coverage is 3,444/4,544 with 1,100 untested and 14/14 ability-free cards covered (`seaside-rangefinder-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Ranger Boots activation

Added 16 actual-materialization scenarios for both actors, matching/nonmatching class, own/opposing turn activation and already-distant champions. Rested Boots reject activation without mutation; natural wake-up enables the rest-and-banish cost. Source banishment precedes resolution, and restored resolution affects only its controller's champion. Distant persists through an opposing turn and expires at the end of the champion controller's turn. Rules basis: Activated Abilities 1–2 and Game Terms, Distant 1–3.

All 18 tests and cards types pass (`ranger-boots.log`, `ranger-boots-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,445/4,544 abilities, with 1,099 untested and 14/14 ability-free cards covered (`ranger-boots-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Bifurcating Fractal activated summon

Added 24 public-action cases across both actors, Cleric/Mage/Spirit champions, awake/rested source, and hand-only/mixed Reservable payment. Invalid costs roll back, including attempted double use of the source's rest for reserve and the explicit rest cost. Sacrifice and reserve payment precede resolution. Restored resolution creates exactly two controlled Core Fractals rested; they cannot immediately pay reserve and wake only on their controller's turn. Rules basis: Activated Abilities 1–2 and Reservable 1–2.

All 24 tests and cards types pass (`bifurcating-fractal-final.log`, `bifurcating-fractal-types.log` under root `output/grand-archive-readiness/`). Initial missing-token fixture registration was corrected; no production code changed. Coverage is 3,446/4,544, with 1,098 untested and 14/14 ability-free cards covered (`bifurcating-fractal-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Cellwarden Droid discounted summon

Added 20 public-action cases for both actors, class gating and 0/1/4/5/6 own graveyard water cards. Non-water cards, opposing graveyard water and field water do not discount. Exact payment and zero-floor boundaries, source resting, rejected repeated use, restored single rested Powercell creation, preserved existing tokens, correct wake timing and subsequent activation pass. Rules basis: Activated Abilities 1–2 (cost payment before effect resolution).

All 20 tests and cards types pass (`cellwarden-droid.log`, `cellwarden-droid-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,447/4,544, with 1,097 untested and 14/14 ability-free cards covered (`cellwarden-droid-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Judas draw into memory and Empower

Added 24 public-action cases across both actors, Mage/Warrior/Spirit champions, one/two activations and expiry. Illegal sacrifices (including self, opposing ally, non-ally and invalid cardinality) and incorrect reserve payments roll back. Costs precede draw; restored resolution moves exactly the top card into memory and resolves the sacrifice-triggered buff. A non-Spell leaves Empower available; repeated uses stack on the first Fireball only, and unused Empower expires. Rules basis: Activated Abilities 1–2 and Empower 1–3.

All 56 card tests and cards types pass (`judas-empower.log`, `judas-empower-types.log` under root `output/grand-archive-readiness/`). No production change. Coverage is 3,448/4,544, with 1,096 untested and 14/14 ability-free cards covered (`judas-empower-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Judas temporary Spellshroud

Added 24 public-action cases for both actors, Mage/Warrior/Spirit class eligibility, friendly/opposing casters, and proactive/reactive Spellshroud. Illegal sacrifice selections roll back. Restored protection rejects new Spell targets and invalidates a pending Fireball; Reposition remains legal as a non-Spell. A Fireball from the next turn's player succeeds after expiry. Rules basis: Activated Abilities 1–2 and Spellshroud 1–2.

All 80 card tests and cards types pass (`judas-spellshroud.log`, `judas-spellshroud-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,449/4,544, with 1,095 untested and 14/14 ability-free cards covered (`judas-spellshroud-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Worn Gearblade prevention

Added 64 public-action cases across both actors, class gating, one/three durability, own/opposing allies/champions and expiry. Invalid targets roll back. Cost payment rests/removes durability immediately; zero durability destroys and banishes the Regalia. Restored pending ability still resolves after source departure. Unrelated damage does not consume prevention; first target damage is reduced by one, subsequent damage is not reduced, and restoration preserves consumption. Rules basis: Activated Abilities 1–2, Durability Counters 3 and Regalia 4.

All 64 tests and cards types pass (`worn-gearblade-final.log`, `worn-gearblade-types.log` under root `output/grand-archive-readiness/`). Initial graveyard expectation was corrected to Regalia banishment; no production changes. Coverage is 3,450/4,544, with 1,094 untested and 14/14 ability-free cards covered (`worn-gearblade-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Worn Gearblade Automaton death trigger

Added 64 public-action cases across both actors, own/opposing victims, Automaton/non-Automaton allies, present/banished source, and damage/sacrifice/bounce/banishment. Actual Fireball, Umbilical Ritual and Reclaim cover the first three modes; a synthetic banish action isolates the fourth. Only controlled Automaton deaths grant durability, repeated deaths can exceed printed durability, and restoration preserves outcomes. Rules basis: Died/Dies 1–1.2 and Durability Counters 2.

All 128 card tests and cards types pass (`gearblade-death.log`, `gearblade-death-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,451/4,544, with 1,093 untested and 14/14 ability-free cards covered (`gearblade-death-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Rapid Deployment Nexus wake ability

Added 128 public-action cases across both actors, class gating, durability 2/3/4/9, own/opposing domains and awake/rested source/target. Invalid targets and unpayable costs roll back. Rest and three durability are paid before waking only the target. At exactly three durability the source is destroyed, yet pending/restored resolution still works. Already-awake domains are legal targets. Rules basis: Activated Abilities 1–2 and Counters, Durability 3 (Siegeable objects destroyed at zero durability).

All 128 tests and cards types pass (`rapid-nexus.log`, `rapid-nexus-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,452/4,544, with 1,092 untested and 14/14 ability-free cards covered (`rapid-nexus-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — FlameTech Manual Cascade

Added 16 public-action cases across both actors, class gating, own/opposing champion targets and Empower expiry. Illegal fire costs and targets roll back. Actual activations progress through all three modes over turns and restoration: two champion damage, then Empower 2, then Regalia sacrifice plus Empower 2 and one top-card draw into memory. Tests check next-Spell-only consumption, expiry, upfront costs and a separate Manual beginning at its own first stage. Rules basis: Cascade 1 and 4, Empower 1–3, Activated Abilities 1–2 and Regalia 4.

All 16 tests and cards types pass (`flametech-manual.log`, `flametech-manual-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,453/4,544, with 1,091 untested and 14/14 ability-free cards covered (`flametech-manual-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Hairpin of Transience wither flow

Added 82 public-action cases across both actors, class gating, all five non-champion card types and own/opposing targets. Source banishment precedes three wither counters; invalid targets roll back. Restored next-main-phase decisions require full three-reserve payment or sacrifice, remove counters and do not recur the following turn. Regalia sacrifices banish. Self-target activation pays banishment but fizzles without adding counters. Rules basis: Activated Abilities 1–2, Wither 1–5 and Regalia 4.

All 82 tests and cards types pass (`hairpin-transience-final.log`, `hairpin-transience-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,454/4,544, with 1,090 untested and 14/14 ability-free cards covered (`hairpin-transience-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Tonic of Remembrance memory choice

Added both-actor class-gated scenarios for memory counts 0/1/2/3/4/8 and all legal selection sizes up to three. Source banishment precedes resolution. Restored selection rejects foreign/wrong-zone cards, duplicates and excessive choices, then moves exactly the chosen cards without changing opposing memory. Actual Reposition responses add a reserve-payment card after activation; that card can be selected when Tonic resolves. Rules basis: Activated Abilities 1–2; printed choice is made at resolution.

All 80 card tests and cards types pass (`tonic-remembrance-final.log`, `tonic-remembrance-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,455/4,544, with 1,089 untested and 14/14 ability-free cards covered (`tonic-remembrance-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Recurring Aethercharge graveyard reload

Added 20 both-actor cases for class restrictions, no eligible host, selection between two hosts and preloaded weapons. Exact reserve payment and wrong-zone activation are validated; restored choices reject foreign/non-Aetherwing/non-weapon/wrong-zone hosts and invalid cardinalities. An actual attack verifies loaded-to-intent movement, damage contribution and return to graveyard, followed by successful reloading. Existing loads are preserved. Rules basis: Activated Abilities 1–2 and Load 1; host choice is made at resolution.

All 26 card tests and cards types pass (`recurring-aethercharge.log`, `recurring-aethercharge-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,456/4,544, with 1,088 untested and 14/14 ability-free cards covered (`recurring-aethercharge-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Band of Burning Verdict granted combat abilities

Added 32 public-action cases for both actors, class gating, Animal/Beast allies, source rest and expiry. Invalid ownership/type/cardinality targets and rested-source activations roll back. The cost rests the source; restored resolution grants exactly +1 power only to the target. Actual attacks prove true sight against stealth, exclude other allies and expire together with the power bonus. Rules basis: Activated Abilities 1–2 and True Sight 1.1.

All 34 card tests and cards types pass (`burning-verdict-final.log`, `burning-verdict-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,457/4,544, with 1,087 untested and 14/14 ability-free cards covered (`burning-verdict-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Banner Slime resolved group bonus

Added 24 public-action cases for both actors, class/rest restrictions and entrants before/during/after resolution. Exact power checks verify source/non-Slime/opponent exclusions and inclusion of other Banner Slimes. A synthetic summon isolates entry timing; actual Reclaim and replay verify source departure does not remove the resolved bonus or grant it to the new source object. Restored resolution/expiry and an ordinary-power attack pass. Rules basis: Continuous Effects, Instanced Effects 1–2 and Activated Abilities 1–2.

All 24 tests and cards types pass (`banner-slime.log`, `banner-slime-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,458/4,544, with 1,086 untested and 14/14 ability-free cards covered (`banner-slime-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Vernal Talisman delayed recovery

Added 24 both-actor cases for class/rest restrictions, Empower 3, turn expiry, non-Spell/non-tera activations and opponent exclusions. Rest is paid before resolution. Restored activations preserve empowered stack properties; recovery waits for an own empowered tera Spell and happens only once, including when a later independent empowerment satisfies the delayed trigger. Rules basis: Empower 1–3 and the printed next-time/this-turn restriction.

All 32 card tests and cards types pass (`vernal-talisman.log`, `vernal-talisman-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,459/4,544, with 1,085 untested and 14/14 ability-free cards covered (`vernal-talisman-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Fractal of Sparks activated damage

Added 24 both-actor cases for class/rest restrictions, own/opposing champion targets, invalid target types/cardinality, upfront rest and restored resolution. A synthetic response banishes the source while its pending ability still deals one damage. Normal cases retain champion damage through the next turn and activate again after waking. Rules basis: Resolving Triggered and Activated Abilities, General Rules 1; Damage 10–13. Initial failures were an illegal Reclaim target in the fixture, corrected without production changes.

All 24 tests and cards types pass (`fractal-sparks-final.log`, `fractal-sparks-types.log` under root `output/grand-archive-readiness/`). Coverage is 3,460/4,544, with 1,084 untested and 14/14 ability-free cards covered (`fractal-sparks-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Lunar Seer activated Glimpse

Added 96 cases for both actors, class/rest restrictions, deck sizes 0/1/2/5 and top/bottom/split ordering. Rest is paid before resolution; wrong-zone activation and invalid selections roll back. Restored pending choices retain the correct controller and looked-at cards. Exact deck ordering and opposing-player isolation are asserted. Rules basis: Game Terms, Glimpse 1–2.

All 99 card tests and cards types pass (`lunar-seer.log`, `lunar-seer-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,461/4,544, with 1,083 untested and 14/14 ability-free cards covered (`lunar-seer-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Fabricator Slime capped summoning

Added 72 both-actor cases for class/rest restrictions, 0/1/2/3/4/8 buff counters and response-time additions. Rest is paid upfront; restored resolution summons at most three Baby Slimes from the current counter count, without removing counters. Tokens enter awake under the correct controller and survive restoration; another activation after waking adds the same count. Existing Pride coverage also passes. Rules basis: Game Terms, Summon 1–3; printed counter cap and rest cost.

All 76 card tests and cards types pass (`fabricator-slime.log`, `fabricator-slime-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,462/4,544, with 1,082 untested and 14/14 ability-free cards covered (`fabricator-slime-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — ChannelTech Charm S empowerment

Added 24 both-actor cases for independent Cleric/Mage class matches, Spirit rejection, one/two sacrifices and expiry. Sacrifice is paid upfront into graveyard; wrong-zone and repeated activations roll back. Restored empowerment stacks additively, survives non-Spell and opposing Spell activations, applies only to the next own Spell, and expires with the turn. Actual Fireball damage verifies the level increase. Rules basis: Empower 1–3. Initial fixture failures were corrected to pay Fireball's class-dependent cost.

All 26 card tests and cards types pass (`channeltech-charm-final.log`, `channeltech-charm-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,463/4,544, with 1,081 untested and 14/14 ability-free cards covered (`channeltech-charm-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Alice, Whim's Monarch Pawn summon

Added 60 both-actor cases for rest restrictions, token/printed/opposing/graveyard Pawns and response-time addition/removal. Rest is paid before resolution even when an existing Pawn prevents summoning. Restored resolution checks the current field; summoned tokens have the correct controller and another activation after waking does not duplicate an existing Pawn. The fixture arranges Alice in lineage and activates through the champion object. Rules basis: Resolving Triggered and Activated Abilities, General Rules 1; Game Terms, Summon 1–3.

All 63 card tests and cards types pass (`alice-pawn-final.log`, `alice-pawn-types.log` under root `output/grand-archive-readiness/`). No production repair. Coverage is 3,464/4,544, with 1,080 untested and 14/14 ability-free cards covered (`alice-pawn-coverage.log`). Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### 19 October 2026 — Briar’s Spindle group-wake compiler repair

Four public-action cases reproduced an incorrect single-ally choice for “wake up each Chessman ally you control.” The compiler now recognizes the group instruction before the singular choice fallback. The regenerated ability wakes all controlled Chessman allies without a prompt. Twelve card cases cover both actors, 0/1/3 eligible allies, own-turn rejection, upfront banishment, restored resolution and opposing/non-Chessman exclusions. Rules basis: Game Terms, Wake Up 1–2.

All 12 card cases and 236 compiler tests pass, along with cards types (`spindle-final.log`, `spindle-types.log` under root `output/grand-archive-readiness/`). Two-generation verification passes at `c51878c91ae2928e9235e7c964aced7d9f3d6634a6eded12985fd89eeb2ae374` (`spindle-verify.log`). Coverage is 3,465/4,544, with 1,079 untested and 14/14 ability-free cards covered (`spindle-coverage.log`). The discount ability remains uncovered. Full-catalog coverage, partial rules and hosted acceptance remain incomplete.

### Discharger — fixed counter removal shortfall

[Discharger](https://index.gatcg.com/card/discharger) and
[Staggering Strike](https://index.gatcg.com/card/staggering-strike) give
a fixed number of counters to remove.
[Counters, General Rules 4](https://rules.gatcg.com/game-mechanics/game-mechanics-counters)
and [Resolution, General Rules 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution)
do not explicitly settle a shortfall. In the absence of a card ruling,
the engine keeps the existing exact-count interpretation. It removes none
when there are too few. It removes the printed number when there are
enough. This is a local interpretation and can change with a ruling.
The separate Recover rule applies to recovery of damage.
The sibling tests exercise zero, partial, exact and excess counts through
public actions and check the follow-up effects. Discharger also checks
both players, both target controllers and both unit types.

### 17 December 2026 — Link Shield and redirected departures

`2026-12-17 Link Shield destruction and sacrifice`

[Link Shield 1–2.2.1](https://rules.gatcg.com/glossary/keywords-and-abilities#link-shield)
uses both “destroy” and “sacrifice” for an attempted sacrifice. We apply the
specific rule 2 for costs and effects. The shield is sacrificed, which also
counts as destruction under [Destruction 3](https://rules.gatcg.com/glossary/game-terms#destruction).
Rule 1 clears the host's temporary damage for both substitutions. This
interpretation preserves sacrifice triggers, permanent damage counters and
the host. It does not depend on the destination zone. A direct banish breaks
the link without substituting the shield for the host.

The engine uses the cause of the departure for both observation and
replacement. The four `src/game/link-shield-*.test.ts` suites check payment,
sacrifice choices, group capacity, temporary damage and references to the
replacement object, including a missing stat. The FlameTech BladeCore card
suite exercises both orders of Regalia and Link Shield replacements, a
nonmatching lineage, snapshot restoration and direct banishment. These
checks cover the overlapping wording. No separate publisher ruling is assumed.

### 17 December 2026 — Playing cards during resolution

`2026-12-17 effect activation declarations`

[Card Activation 1.5–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation),
[Resolution 2 and 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution)
and [Searching and Finding 1–5](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding)
govern the choice, declaration and continuation separately. An explicit
optional play remains optional through the selected card's announcement.
A mandatory play cannot force an impossible fixed payment or require an
illegal target. The resolver checks each pending play against the state
after earlier payments. It continues with any independent instructions.
Only a filtered private search permits a player to fail to find an eligible card.

The effect activation, preview and payment tests cover mandatory failures,
restoration and sequential payments. Clockwork Musicbox, Coronal of
Rejuvenation, Ciel, Facet the Forgotten, Bertha, Tribute Singer, Diao Chan and
Slime Calling cover declines, counter payments, mixed card types and deck
remainders. The checks use the actual announcements. The engine does not
sample random modes or use a bounded command list to rule out a play.

`2026-12-17 effect materialization declarations`

[Card Materialization 1–3.4](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization)
requires an eligible host for Link, payment of additional costs and a valid
choice of payment method. The production cost calculation now supplies legal
examples for mandatory choices and the command list. It accounts for
Floating Memory, cards also needed by additional costs, and Link Shield
sacrifice groups. The Lacunarity Guide suite demonstrates the printed cost,
Floating Memory and the optional sacrifice of two Fractal phantasias.
`src/commands/effect-play-legality.test.ts` exercises nine unavailable cards
alongside an eligible alternative, legal Link declarations and Dragon's
Dawn with overlapping payment sources. The six cases in the shared
`materialize-from-deck.ts` contract exercise the selection and restored play
using actual cards. Eligibility checks leave undecided declarations open
when the outcome depends on further choices.

### 17 December 2026 — Pantheon and card behavior

The Pantheon fixture uses the production player setup. The Boon suites
check three-player targeting, gained Boons, cost restrictions, combat,
delayed effects and each player's choices. The first Boon test also runs
pregame. See [Bestowing Boons 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-bestowing-boons),
[Boons 1–6](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-boons)
and [Pantheon 1–5](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-pantheon).
Cost reductions count face-up Boons the player has gained. Provocation
requires a different defender and respects legal attack restrictions under
[Attack Declaration 1.4 and 2](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attack-declaration).

The Cardistry suites exercise distinct reserve costs and one use per source.
Seven of Hearts targets one opponent. Senaris counts the next three qualifying
damage events across all sources under [Damage 16](https://rules.gatcg.com/game-mechanics/game-mechanics-damage).
Emberslash checks rest, zero or one weapon and the discard on attack under
[Attack 2–8](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-attack)
and [Weapon 4–7](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-weapon).

The related entry, death and attack suites use [On Enter 1, On Death 1–2,
On Attack 1, On Kill 1–3, Foster 1–3, On Foster 1, Taunt 1–4 and Steadfast 1](https://rules.gatcg.com/glossary/keywords-and-abilities),
[Counters 1–6](https://rules.gatcg.com/game-mechanics/game-mechanics-counters)
and [Banish 1–3, Glimpse 1–2, Negate 1, Recover 1–2 and Suppress 1–3](https://rules.gatcg.com/glossary/game-terms).
A single-graveyard selection must be possible within one owner's graveyard.
The selected cards are used once. Negation tracks the actor and the controller
of the negated activation separately. Moonveil Android and Abnegation test
both directions of that distinction.

### 17 December 2026 — payments, mastery and hidden cards

Tests for Argus, Furnace Drone, VelTech Presidential Card and Converge
Reflections check the payment source, the available cards and the amount
spent under [Card Activation 1.5–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation).
The Kindle, Imbue and Floating Memory suites cover qualifying payments and
ineligible alternatives under [Kindle 1–2, Imbue 1–3 and Floating Memory 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities).

The Merlin tests gain the mastery through an actual level up and earn
counters through card activations. They check [Fractured Memories 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-mastery)
and [Sheen X+ 1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-restriction-abilities).
Infinite Scintillation and the champion hit ability use the number of
counters moved by the action. The latter preserves that result through the
reflexive trigger. The ally kill and Memorite Obelith tests read the
departing object's counters. Shardwing Searchlight, Shardforged Blade and
Crystallized Anthem check the duration and recipients of the bonuses.

Merlin, Brilliant Vestige, Trickster of the Fae Realm and Sinister
Mindreaver record the viewer separately from the owner of the hidden
cards. The opponent's permission to activate a banished card lasts through
their next turn. Trickster returns only the cards banished by that instance.
Mindreaver replaces the number discarded under [Discard 1–3](https://rules.gatcg.com/glossary/game-terms).

### 17 December 2026 — resolution order, Chessmen and Omens

[Resolution, General Rules 2–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution)
requires a card's instructions to resolve in printed order. Chosen values
remain fixed at announcement. The engine calculates a paragraph's derived
values when it reaches that paragraph. Blossoming Denial counts both
Flowerbuds it just summoned. Automata Genesis counts its three new Titans,
includes non-ally tokens in the count and gives the bonus to each token ally
without requiring a target. Vainglory Retribution records the amount
prevented before creating the next-turn trigger.

The [Senaris card text](https://index.gatcg.com/card/senaris-six-of-diamonds)
counts the next three qualifying damage events across all sources. The
replacement suite checks that case and retains a separate per-source test.
[Golden Checkmate](https://index.gatcg.com/card/golden-checkmate) applies
one reduction per named piece type. Repeated pieces of a type count once.
Field of Ranks and Files checks who controlled an entering ally and counts
the first Command activation even if it was negated. Tests cover two turns
and the delayed win, using [Command 1–2 and Commanded Will 1](https://rules.gatcg.com/glossary/keywords-and-abilities).

[Omen 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-counters)
counts the marked cards in banishment. [Servile Possessions 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-mastery)
uses one tier at a time. Tests cover duplicate counters, ownership, reserve
costs, power, short decks, zone changes and the expiry of effects.
[Sinistre Stab](https://index.gatcg.com/card/sinistre-stab) uses
[On Hit 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities).
The tests interpret "otherwise" as the case below five Omens. With at least
five, the optional move is available only for a hit champion.

Awaken Ombre, Windy Leap and Sylph's Envelopment verify the field entry
event as well as the final state. A card that returns rested enters rested.
A Phantasia returned with an additional buff counter has that counter on
entry. These moves use the existing entry replacement and counter checks.

### 17 December 2026 — play, multiplayer and granted abilities

[Play/Played 1–2](https://rules.gatcg.com/glossary/game-terms#playplayed)
includes activation and materialization. A single event now matches either
the specific play method or the general condition. Alice, Phantom Monarch
checks the host's lineage at that event, before the new Curse enters it.
The tests use both permanent and inherited effects, both hosts and both
play methods. [Champion 7](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-champion)
also applies when the Curse's owner and the host's controller differ.
Frozen Divinity checks the previous base level on replacement and the
incoming base level on its own level-up trigger.

[Beckon Attention](https://index.gatcg.com/card/beckon-attention) tests
[Redirect 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-objects-and-targeting#redirect)
with three players. The interpretation of [Combat 4.1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attacking-and-the-combat-phase)
is that the original defending player retains that role and the new
defender's controller also has it. Only current defenders can retaliate
under [Retaliation 3](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-retaliation-step).
Tests for [Crowd's Favor 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-statuses#crowds-favor)
exercise transfers and individual opponents' decisions in Pantheon.
[Influence 1 and Rest/Rested 1, 5](https://rules.gatcg.com/glossary/game-terms)
govern the hand and memory total and which allies can pay a rest cost.
For [Incandescent Reliquary](https://index.gatcg.com/card/incandescent-reliquary)
the tests treat a tie for least influence as qualifying. The card does
not specify a tiebreaker.

[Imbue 1–6, Kindle 1–2 and Aethercalling 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities)
apply to granted abilities while the granting source is active. Tests
check element, subtype, payment, controller and host restrictions.
[Agility 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities#agility-n)
returns the selected cards at the start of the end phase. Tests include
short memory, optional preparation, class and name restrictions and
an actual combat kill. Shifting Currents tests every other direction
and rejection of the current direction.

### 17 December 2026 — information, costs and resolution order

[Glimpse 1–2 and Gather 1–3](https://rules.gatcg.com/glossary/game-terms#glimpse)
use the cards actually available. A change to the Glimpse amount updates
the cards offered in the same decision. Tests apply two modifiers in both
orders and resume the decision from a saved match. See
[Replacement Effects 2, 3.1](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-replacement-effects).
[Public vs Private Information 6.1](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-public-vs-private-information)
covers the Tristan and Three Visits example. Tests compare the views of
both players and attempt to activate an unknown face-down card. Permission
to play a known card is checked at its origin, including its cost effect,
and expires on the stated turn or when the card changes zones. See
[Card Activation 1.1, 1.7–8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation).

[Copying Objects 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-copy#copying-objects)
and [Aethercalling 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#aethercalling)
are exercised through Aetherial Projection and a weapon attack.
[Cost 1–3](https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost)
distinguishes memory and reserve costs. Tests for the three Aces check
each total of 6, 10 and 21 and both adjacent values. The checks include
a Suited Phantasia and a memory-cost item.
[Resolution 2, 6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution)
and [Empower 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#empower-n)
apply to each instruction in order. Pure Cytosynth counts after milling.
Found Power needs the Crest for both the discard and the draw.

[Cascade 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities#cascade)
tracks the source instance. [Activated Abilities 3](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities)
prohibits another activation when no legal mode remains. Lucca tests
three activations, the unchanged state on a fourth attempt and the legal
commands. Augustine checks the targets and duration of each mode.
Waterfall Sage tests a later attack after the last printed trigger.

### 17 December 2026 — state, search and direction changes

[Foster 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#foster)
and [Fostered 1–4](https://rules.gatcg.com/glossary/game-terms#fostered)
allow only one transition to Fostered. Tests include two recollections,
a grant from Caretaker Horse, both players' graveyards for Sasha and
a death trigger for Crest of the Alliance. Seasoned Shieldmaster checks
an ally's state and Yuan Shao checks its supertype. Capitalization at
the start of the sentence does not add a subtype requirement.
[Recover 1–2](https://rules.gatcg.com/glossary/game-terms#recover)
caps healing at the champion's current damage.
[Wither 1–5](https://rules.gatcg.com/game-mechanics/game-mechanics-counters#wither)
tests payment, sacrifice and removal at the next main phase.
[Multistrike 1, Floating Memory 1–3, Pride 1, Taunt 1 and True Sight 1](https://rules.gatcg.com/glossary/keywords-and-abilities)
have card tests for target count, class, current level and payment.
[Aenean Progression 1](https://rules.gatcg.com/glossary/keywords-and-abilities#aenean-progression)
checks a second activation on a later turn.

[Brew 1–4, Starcalling 1–4, Imbue 1–6 and Preserve 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities)
cover the cost, trigger and resulting zone. Tests use actual ingredients,
a Glimpse decision, a destroyed linked ally and the replacement of a
materialization. Natural Order checks the chosen order and the destination
of previously preserved cards.
[Scavenge 1](https://rules.gatcg.com/glossary/game-terms#scavenge-n)
stops at the first qualifying card. Edge of Tomorrow records a name
only on success. Stormblade Squire reads the cost after the banishment.
Devil's Lifeline lets the player choose damage at resolution and uses the
actual damage after a replacement. The choice is an effect instruction.
It does not set an X cost under [Card Activation 1.3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation).

[Shifting Currents 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-mastery#shifting-currents)
tests facing, end phase changes, transitions, multiple changes in a turn
and the four cards banished by Kongming, Erudite Strategist. Jadelight
Protector checks [Steadfast 1 and Retort 1](https://rules.gatcg.com/glossary/keywords-and-abilities)
on a rested defender. A keyword-only change does not require the engine
to rebuild the list of abilities for every player state query.

### Fatestone, Fatebound and Shenju

[Card Activation 1.3, 1.5 and 1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
place the choice of alternative cost, the target and payment before
resolution. Clash of Fates spends one quest counter from Guo Jia when
that alternative is chosen. Its Vigor applies to the targeted Shenju.
Felicitous Flock gives its keyword to the token it just summoned.
Guo Jia, Chosen Disciple reveals the remaining material deck only without
a Fatestone regalia. Tests cover no match, tied lowest costs and an
ineligible lower-cost card.

[Transform 1–2 and Suppress 1–3](https://rules.gatcg.com/glossary/game-terms)
and [Buff 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-counters#buff)
cover which counters persist, which stats they can change and the face
and state of a returning object. The Fatestone tests pay actual transform
costs, test both sides of counter thresholds and check the returned card
after an [On Banish 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#on-banish)
trigger. Avatar of Byakko compares base power before buffs. Avatar of
Genbu checks the controller's graveyard and both granted keywords.

### Timing, payment and thresholds

[Ephemerate 1.1–1.5](https://rules.gatcg.com/glossary/keywords-and-abilities#ephemerate)
and [Ephemeral 1](https://rules.gatcg.com/glossary/game-terms#ephemeral)
distinguish an ally on the field, an action on the stack and an Attack
in the intent. Tests cover all three lifetimes through banishment.
Thanatotic Hemosynth grants a cost read from the spell at activation.
The entry trigger's target binding has expired by then.

[Fast Activation 1–2 and Link 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities)
cover responses and Link targeting. Nightframe Hound's Bike checks all
stack items targeting the linked ally. Each controller has a separate
payment before [Negate 1](https://rules.gatcg.com/glossary/game-terms#negate).
This is an unordered selection of all matches. The later optional buff
applies to the linked ally only, up to three buff counters.
Accelerate and Spurred Gallop expire after a matching activation or
the end of turn. Cascade tests include the last printed stage and a
rejected further activation with no payment under
[Activated Abilities 3](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities).

[Class Bonus, Element Bonus and Vigor](https://rules.gatcg.com/glossary/keywords-and-abilities)
have tests for both sides of their restrictions, including banishment
from memory and waking an actual attacker. Transfusive Aura rechecks
damage for each recovery. Venous Core checks damage, lineage and spell
subtype before preventing a negation.
[Enlighten Counters 1–2](https://rules.gatcg.com/glossary/game-terms#enlighten-counters)
cover the counters on a champion. Discover the Divine checks that a
level-up requires the entire optional payment and preserves the excess.

### Damage prevention and loading

[Damage Prevention 4–11](https://rules.gatcg.com/game-mechanics/game-mechanics-damage-prevention)
distinguishes a shield from a single attempt. An unpreventable hit leaves
a shield intact, but can use up a single attempt. Radiant Repudiation,
Crystallized Anthem, Perfect Repulsion and Assassin's Mantle check the
amount actually prevented before applying the extra benefit. In a single
paragraph, both targets of Radiant Repudiation are chosen on activation.
In the separate paragraph of Searing Rebuke, each matching event creates
a trigger with its own target. Tests include unrelated prevention,
unpreventable hits, repeated small hits and an opposing champion.
Righteous Retribution adds the prevented amount to the first champion
attack on the next turn. It does not change the champion's power stat.

[Bulwark 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-counters#bulwark)
covers a single combat instance. The tests check optional payment,
the entering ally and the subsequent damage event. Shilowen and Forest
Cake apply counters to that ally. Hot Cake keeps that ally's identity
when a later attack provides a different event subject. A separate
choice, as on Lesser Boon of Revelry, still applies to the chosen ally.

[Load 1 and Loaded 1–3](https://rules.gatcg.com/glossary/game-terms#load)
and [Loaded Cards 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-object-specific-zones#loaded-cards)
distinguish the host from the card placed underneath it. An unloaded host
becomes loaded on the first such move. Shadow's Twin and Loaded Thoughts
observe the host. Tests cover a different Gun, expiry of the power
modifier, the move to intent, and the number of On Hit effects. The
Aetherwing tests check controller, weapon type, optional loading and
the preceding card effect.

### Preparation, costs and activated abilities

[Prepare N 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#prepare)
makes preparation optional. Shadowstrike reads X only when prepared.
Tests cover the unprepared attack, choice of X and the actual cost.
Other cases check preparation on reveal, level-up, kill and attack,
including the Class, Element and lineage requirements.

[Activated Abilities 1–6](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities)
separates payment from the subsequent effect. Keeper of the Wild and
Draught of Stamina leave the field as a cost. Liquid Amnesia reads its
former age. Nullifying Mirror changes the selected player's memory,
including later additions. Tricastles of Lucenia accepts a payment by
either player and regains its restriction after the turn.
[Counter rules 4–5](https://rules.gatcg.com/game-mechanics/game-mechanics-counters)
apply to Orb of Sealing. The targets must be face up in one banishment.
When the Orb leaves, the engine turns up only the cards that actually lost
a seal, across all banishments. Revoker Bell returns its own selected
card on departure, including after a saved game is restored.

### Suppression and Links

[Suppress 1–3](https://rules.gatcg.com/glossary/game-terms#suppress)
creates independent return triggers at the next end phase. Tests cover
both controllers, simultaneous returns, an excluded object, interrupted
combat and Whirlwind Threads checking only successful suppression this
turn. Fanned Synchron now receives the source object of an opposing
On Enter trigger and applies the correct Wind or ordinary damage.

[Link 1–7](https://rules.gatcg.com/glossary/keywords-and-abilities#link)
and [Linked / Linked to 1–2](https://rules.gatcg.com/glossary/game-terms#linked-linked-to)
describe a direct link between the two objects. The engine reports the
new attachment and its host once. VelTech Armiger and Outfitted Ravager
respond to the correct link. Other tests cover Ranged stacking, Pride,
Taunt, redirection, power, recovery and an ability granted to an ally.
Stabilizing Bladecore adds durability to its linked Sword on level-up
without a second target. Thermal Break checks the host that held the
destroyed item. A host that left and returned is a different object.

The [Camil erratum](https://api.gatcg.com/cards/camil-basked-abundance)
of 16 August 2026 specifies the owners' memories. Record each direct
Link when the host leaves. After the state-based sacrifices, follow
each item across its first departure only. Tests distinguish a separate
host, a Phantasia, a previously destroyed item and a card banished in
response. The [Fractured Crown ruling](https://api.gatcg.com/cards/fractured-crown)
of 9 August 2023 requires the Unique supertype. Copies of the same
Unique ally count separately. Tests also cover Class Bonus and the
first attack on two successive turns.

### Destruction, death and reflexive triggers

[Destruction 1–7](https://rules.gatcg.com/glossary/game-terms#destruction)
and [Card Activation 1.3–1.5](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
apply to announcement restrictions and resolution. Immaterial Dissolution
checks the combined reserve cost. Annihilation chooses a number during
resolution and checks actual damage after prevention. Tests for equipment
destruction check both types of cost. Enervating Decay checks the life
stat before destruction, including modifiers from a Link.

[Abilities 13–14](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities)
and [Triggered Abilities 5, 10–12](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
apply to a source that has left play. Rumble Coordinator checks its
previous static counters. Harvester Mk II and another Automaton keep
their granted triggers when both leave together. Tests include negative
cases for banishment, insufficient cards, class, influence and a moved
source. [Reflexive Trigger 1–2](https://rules.gatcg.com/glossary/game-terms#reflexive-trigger)
puts the follow-up on the stack after the first action finishes. Mystic
Purifier, Smashing Force and Harbinger of Lightning choose their targets
then. The [Harbinger rulings](https://api.gatcg.com/cards/harbinger-of-lightning)
of 2 March 2025 require banishing the former ally from the graveyard and
exclude variable costs from the sum. The implementation requires both
banishments for the follow-up. Tests include an empty memory and removal
of the source before the death trigger resolves.

### Powercells, distance and deck positions

[Activated Abilities 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-activated-abilities)
and [Triggered Abilities 5, 10–11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
distinguish an ability activation from a card activation. Trained Birdroid
checks the targets of the former. VelTech QA Tester checks the targets
of each earlier activation before counting it. Powercell tests use
actual sacrifices, including a declined payment and the choice of mode.
[Aegis of Dawn](https://api.gatcg.com/cards/aegis-of-dawn) repeats the
word Drone in the token name. The compiler resolves it to Automaton
Drone. The catalog retains the original wording.

[Distant 1–3](https://rules.gatcg.com/glossary/game-terms#distant)
and [Ranged N 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#ranged)
apply to the unit that changes state. The tests distinguish entering
distant from becoming distant again and check expiry on the controller's
turn. [Ordering Cards 1, 4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/ordering-cards)
gives the Cosmic Focus example. Cosmic Focus and Trine Recursion preserve
the order of the other cards and put a face-down card at the requested
position, or at the bottom of a short deck. Tests include both deck
owners, an empty deck and a restored game.

### Deluge, Phantasias and responses

[Card Activation 1.1–1.5](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
puts the card on the stack before target selection.
[Ardus rulings of 27 March 2026](https://api.gatcg.com/cards/ardus-floodborne-deacon)
require separate declarations for the two instances of Liquidation.
Losing Ardus removes only the gained target, even if it leaves with
Ardus. Gaining Ardus after announcement makes the new mandatory target
unavailable, so the activation fizzles. Tests check legal commands and
restored play. They also cover Deluge on an intent, a permanent, two
load triggers and a card with an untargeted Deluge paragraph.

[Spellshroud 1](https://rules.gatcg.com/glossary/keywords-and-abilities#spellshroud)
applies to entry triggers performed as Spells. Entrancing Filigree returns
the tracked object rested on entry. If the source leaves before its
banishment effect resolves, its return trigger has already occurred.
Krustallan Ruins offers payment to the controller of the entering ally.
The [Fracturize rulings of 9 August 2023](https://api.gatcg.com/cards/fracturize)
retain names and stats and replace all original types and subtypes.
The new object characteristics are Cleric, Fractal and Phantasia. Tests
check loss of an activated ability and payment with
[Reservable 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#reservable).
Gloamspire Mantle and Maiden of Shrouded Fog require both Phantasia and
Ally. Tests check [Ambush 1](https://rules.gatcg.com/glossary/keywords-and-abilities#ambush)
through retaliation and [Inherited Effect 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#inherited-effect)
with Dreaming Wish on top, below the top and absent.

[Negate 1–1.2](https://rules.gatcg.com/glossary/game-terms#negate)
keeps the original payment. The tests check costs from zero to three,
declining, unpreventable damage, specific activation types and the zone
of the source after negation. [Ending Phases 1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-ending-phases)
and the [Lost Promises ruling of 4 December 2025](https://api.gatcg.com/cards/lost-promises)
distinguish pending activations from intents. Tactical Retreat banishes
an unresolved spell. Lost Promises deals its damage before combat cleanup
moves the intent to the graveyard.

[Unblockable 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#unblockable)
applies when choosing attack targets, before On Attack triggers. Guided
Starlight and Suzaku's Command use an effect for the chosen unit's next
attack this turn. Tests check Taunt, Intercept, payment, expiry, an
unrelated attacker, a second attack and prevention against a transformed
Shenju and an ordinary Beast.

### Class, element, Imbue and turn restrictions

[Class Bonus](https://rules.gatcg.com/glossary/keywords-and-abilities#class-bonus)
and [Element Bonus](https://rules.gatcg.com/glossary/keywords-and-abilities#element-bonus)
use the actual champion. Tests check the same effect with and without
each restriction. An ally or weapon can qualify for Banner Knight.
Baidi checks the class of the affected unit. Twilight Slime checks the
champion separately from other Slimes. [Retaliation step 1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-retaliation-step)
requires positive power before a unit can retaliate.

[Imbue 1–7](https://rules.gatcg.com/glossary/keywords-and-abilities#imbue)
applies to the reserved cards. Tests use actual payments and check the
reveal, threshold, class and entry consequences. Haniel modifies both
the target and itself before recovery. Cauterizing Seraphim includes
Norm and basic element allies. [Drawing Cards 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-drawing-cards)
counts individual draws. The [Tithe Proclamation erratum](https://api.gatcg.com/cards/tithe-proclamation)
applies to each player. Tests check the first turn exception for both
seats, off-turn draws and a later turn's normal draw. [Blessed Clergy](https://api.gatcg.com/cards/blessed-clergy)
counts materialization and activation together on the selected player's
next turn. Eternal Magistrate protects the opposing material deck outside
that player's materialize phase. The initial spirit placement is a separate
game action.

[Card Activation 1.2–1.3, 1.7–1.8](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
checks elements before computing the cost. Flourishing Restoration charges
two extra reserve if Diao Chan invokes the waiver. Tests cover mandatory,
optional and ineligible branches in discovery, preview and execution.
Legendary Saddle's permission survives its departure. Hemorrhaged
Intimidation counts complete groups of eight and taxes only the next
opposing activation. [Floating Memory 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#floating-memory)
and [Card Materialization 2–3](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization)
apply separately to the payment source and the card being paid for.
Orchestrated Seizure checks the opposing graveyard and the exact payment
phase. An earlier activated ability and a later materialization cannot
spend that permission.

### Next attack, weapons and ammunition

[Continuous Effects, General Rules 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects)
and [Triggered Abilities 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
distinguish a next-attack modifier from a triggered ability granted to
that attack. Aenean Tailwind Boost and Luminous Surge apply without an
extra stack entry. Mordred gains both power and the On Hit ability for
one attack. Martial Flowstate sacrifices itself, draws into memory and
modifies the champion's next attack. Tests include unrelated attacks,
stacked bonuses, a second attack and turn expiry.

[On Attack 1](https://rules.gatcg.com/glossary/keywords-and-abilities#on-attack)
applies to units, weapons and cards in intent. The [Seiryuu's Command ruling
of 2 March 2025](https://api.gatcg.com/cards/seiryuus-command) adds two
instances to each qualifying trigger. A Blazing Direwolf attack has three
separately targeted triggers after one Command and five after two. Tests
also check the unaffected Beast and expiry. Rampant Bladehand chooses
the weapon during resolution. Lancelot and Baby Red Slime test acceptance,
refusal and insufficient resources. Steady Sharpshooter spends all aim
counters for cumulative [Ranged](https://rules.gatcg.com/glossary/keywords-and-abilities#ranged)
bonuses within one attack.

[On Hit 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#on-hit)
and [On Kill 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#on-kill)
check the combat participant and actual recipient. Tests exercise a weapon's
last durability, an intent, a surviving enemy, both kinds of units and
[Varuckan Soulknife's erratum](https://api.gatcg.com/cards/varuckan-soulknife).
For Malignant Athame the optional action ends with the swap. The following
condition checks the resulting memory even after refusal, per
[Resolution 2, 5–6](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution).
Purified Shot uses actual damage and the hit opponent's graveyard.
Tasershot tracks the champion through a level change until the attacker's
next turn. Nox counts remaining [influence](https://rules.gatcg.com/glossary/game-terms#influence)
after discarding. Pleiades grants a separate On Hit to each qualifying Astra
Aethercharge in the attacker's intent.

### Weapon effects, damage recipients and play after a kill

The [Palvor Sword rulings of 4 December 2025](https://api.gatcg.com/cards/palvor-sword)
specify a state-based return. If the Sword leaves before entry resolves,
the cards stay in the graveyard. Once it resolves, the affected cards
return face up when that Sword leaves, even after it loses all abilities.
The return uses the original field object and each card's uninterrupted
stay in banishment. A card moved again is outside that set. Revoker Bell
uses the same duration wording for a single card. Its application of the
Sword rulings is an interpretation. Tests include restoration from a
snapshot between banishment and departure.

The [Blastshot Pump rulings of 19 January 2024](https://api.gatcg.com/cards/blastshot-pump)
apply during damage. The attacking player chooses an additional opposing
unit if one is available. That unit receives combat damage at the amount
in effect at the replacement and has no new retaliation step. The original
hit still occurs with no other eligible unit. Incendiary Shot tests both
[On Hit events, rules 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities#on-hit).
Aenean Ward tests both replacement orders and a saved choice.

[Command 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#command)
and the [Eternal Directive rulings](https://api.gatcg.com/cards/eternal-directive)
identify the ally that attacks. Uncanny Realization checks that ally's
Unique supertype. Windfall Check uses the hit player's graveyard and
Bishop's Cross uses the killed unit's last life stat. The
[Icebound Slam ruling](https://api.gatcg.com/cards/icebound-slam) checks
the Water count after the mill. Strike of Singularity instead checks the
defender's hand during combat, including a last card spent in response.
Pierce the Heavens checks Jin and a level-up on this turn before
[Unblockable 1](https://rules.gatcg.com/glossary/keywords-and-abilities#unblockable)
permits ignoring Taunt. Siphoning Stab uses the actual Polearm hit after
prevention.

[On Kill 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#on-kill)
and the [Slay the King rulings of 9 August 2023](https://api.gatcg.com/cards/slay-the-king)
lead to an optional play with the card's ordinary element and cost checks.
The sibling test uses Nature's Insight to put a reserve card into the
material deck [preserved](https://rules.gatcg.com/glossary/keywords-and-abilities#preserve).
It checks the activation and materialization paths, underpayment, refusal,
a surviving ally, and a previously banished card.

### Spirit choices, reserve payments and entry effects

[Element 4](https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-element)
lists Fire, Water and Wind as the basic elements. Prismatic Spirit can
choose any two even with no such card in a deck. Its tests check pregame
choices, restored choices, command discovery and level-up. The
[Flawless Spirit of Mordred ruling](https://api.gatcg.com/cards/flawless-spirit-of-mordred)
distinguishes the level-up restriction from the Mordred bonus.
[Reservable 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#reservable)
makes resting a form of reserve payment. Wildheart Lyre checks the card
being paid for. A rest for another purpose cannot trigger its reward.
Effigy of Gaia checks both the class bonus and the type and subtype of the
ally, or an opposing Cleave activation for the separate life effect.

[Wither 1–5](https://rules.gatcg.com/game-mechanics/game-mechanics-counters#wither)
governs the subsequent payment and sacrifice of the selected objects.
Diao Chan, Idyll Corsage tests both sides of the field and the
non-champion restriction. The Flowerbud belongs to the player who
controlled the destroyed object. The existing engine test transfers
control before destruction and restores the pending ability.

Under [Replacement Effects 1–5](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-replacement-effects)
the chosen domain enters without Upkeep after the Right of Realm sacrifice.
The test checks the first relevant materialization with and without the
sacrifice. Silvie's discount and entry counters apply to the same next
qualifying activation. Negating it leaves no counters for a later Slime.
The [Phantasmagoria ruling of 4 December 2025](https://api.gatcg.com/cards/phantasmagoria)
expressly permits moving the whole graveyard even when empty. This ruling
does not make a required sacrifice or a rest succeed without an object.

### Conditional consequences and reflexive triggers

[Triggered Abilities 2 and 11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
and [Reflexive Trigger 1–2 and the Umbra Sight example](https://rules.gatcg.com/glossary/game-terms#reflexive-trigger)
distinguish a trigger from an instruction conditional on an earlier action.
“If you do” tests success during the same resolution. Supernova
Divination sacrifices at ten, removes opposing abilities and deals
unpreventable damage before another Opportunity. Removing it in response
prevents the sacrifice. The two Promise items, both Potion Infusions
(Animate and Frostbite), Ombreux Chevalier and Augustine check the same
boundary. Azrael's two instructions also resolve together.
[Last-Known Information 1–1.2](https://rules.gatcg.com/game-mechanics/game-mechanics-card-and-object-information#last-known-information)
identifies a controller on the field even when a borrowed object subsequently
returns to its owner's zone. Tests transfer control before Augustine,
Azrael, Crackling Incineration, Shatter the Brittle, the three Bloom
actions and Ravaging Tempest resolve.

“When you do” creates a separate trigger from the original source.
Umbra Sight enters the lineage before its damage trigger. Limitless Defiance
locks in the Warrior action and attack cards it banished. Their reserve
price is zero, the attacker's rest is still due, and Jin can wake before
the activation resolves. Tests negate only that trigger and check expiry.
[Starcalling 1–6](https://rules.gatcg.com/glossary/keywords-and-abilities#starcalling)
and [The Elysian Astrolabe's ruling of 19 January 2024](https://api.gatcg.com/cards/the-elysian-astrolabe)
require the original Glimpse effect to finish before the Starcalled card
resolves. Only the replacement price creates Glimpse 5 above that card.
The tests also pay the printed price, reject underpayment and restore a
pending Glimpse.

### Ally triggers, costs and combat

[Triggered Abilities 2.1, 3.1–3.2 and 4](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
and the [Scale of Souls rulings of 19 January 2024](https://api.gatcg.com/cards/scale-of-souls)
require a condition between the triggering event and the effect to hold
before announcement and again at resolution. Tests cover a missing trigger,
a failed condition after a response and a successful consequence. They
include the actual number of counters on Cutthroat Operative, Balance,
Performance Enthusiast, the sacrifice on Relic of Sunken Past and targeting
for Fractal of Rain. An instruction beginning with “If” after the On Enter
keyword is checked as an effect. [Influence 1](https://rules.gatcg.com/glossary/game-terms#influence)
counts cards in hand and memory after the activation cost. Tests check both
sides of thresholds and control changes before resolution. Windstrike
Soldier checks accepting, declining and rejecting payment without enough
reserve. Portside Pirate and Illusory Armsmaster put their counters on the
specified ally and weapon respectively. Ashfletched Bowman checks
[Ranged 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#ranged)
and Incinerator Felindroid requires the Fire cards before choosing a target.

[Hit 1–4](https://rules.gatcg.com/glossary/game-terms#hit) and
[On Hit 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#on-hit)
require positive combat damage. The damage event identifies the recipient
and source as they existed at that hit, including a retaliator. Returning
either to the field creates a different object for subsequent checks.
[Corhazi Arsonist, 9 August 2023](https://api.gatcg.com/cards/corhazi-arsonist)
and [Brackish Lutist, 2 March 2025](https://api.gatcg.com/cards/brackish-lutist)
replace the affected death with banishment. Tests cover prevention, an
unrelated death, later lethal damage, a new turn, the owner’s Class Bonus,
and the absence of both graveyard entry and an On Death trigger. Xiao Qiao
also verifies the exact destination. Blazing Destrier, Sun Jian, Atmos
Shield and Shademist Priestess exercise target, retaliation, redirection
and damage-source restrictions.

### Ally abilities outside the field and printed durations

[Abilities 5–7, 9 and 13](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities)
allow an explicit functional zone. [Liminal Guide, 18 July 2025](https://api.gatcg.com/cards/liminal-guide)
must be in the graveyard when the trigger resolves. Tests remove the Guide
in response, then separately prove return, Ephemeral, the draw and eventual
banishment. Flagrant Guide deals unpreventable damage using the new base
level only after leveling up. Tests cover new levels one through three,
a temporary level bonus, no destination and declining. Three- and
four-player tests for Conduit of Bloodfire total the damage counters
removed across all opposing champions, then round down once.

[Continuous Effects, General Rule 2, Instanced Effects 1–2 and Static Effects 1](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects)
distinguish a conditional grant from a trigger. Zhang He, Naia and Warrior
of the Fae Realm can switch off and on with control, but leaving the field
ends the grant. [Warrior of the Fae Realm, 27 March 2026](https://api.gatcg.com/cards/warrior-of-the-fae-realm)
permits the chosen Sword attack beginning on the next turn, without putting
a separate trigger on the stack. The original source and the selected
card each have to be the same object. [Naia, 17 May 2024](https://api.gatcg.com/cards/naia-diviner-of-fortunes)
retains permission after losing Class Bonus. Tests replay the source and
banish the same card again to check that old permissions stay expired.

Cheshire Cat, Numinous Monk and Bandit Gaze Leader test payment and
targeting by the actual ability bearer, including Spellshroud.
[Jubjub Bird, 4 December 2025](https://api.gatcg.com/cards/jubjub-bird-mimsy-ghast)
leaves a permanent copy named Drib Bujbuj. The copy keeps its name, Stealth
and stats after the original leaves and a snapshot is restored. Peacock
of Prosperity may deploy another copy from memory. Zinn replaces whole
Silvershine and Fraysia batches with Volnia only for Arisanna's controller.
[Solomon, 27 March 2026](https://api.gatcg.com/cards/solomon-master-of-elements)
grants a lasting elemental exception for the eight generated names.
A generated Sight and a separately drawn copy can both activate, even
after Solomon leaves. Another Arcane card and the opponent do not benefit.

### Action restrictions, choices and results

[Restriction Abilities 1–3 and Class Restrictions 1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-restriction-abilities)
apply to the ability after the printed restriction. The printed
[Aphotic Ruin](https://api.gatcg.com/cards/images/87fu6lmp0o.jpg) and
[Resonating Fugue](https://api.gatcg.com/cards/images/jnmcqq2u9p.jpg)
separate their conditional discounts from the next instruction with a single
line break. Each suite pays both the reduced and the ordinary price. The
[Aphotic Ruin ruling of 2 March 2025](https://api.gatcg.com/cards/aphotic-ruin)
requires one Wither payment for all four counters. The cases include
refusal, insufficient payment and exact payment. Ameliorating Mantra uses
the same fixed-count interpretation as Discharger for a counter shortfall.

[Continuous Effects, Instanced Effects 1–2 and Layers 2.6](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects)
govern Into the Fray and Resonating Fugue. The former counts the other
allies when it resolves. Later arrivals and departures do not change the
bonus. The latter swaps the final power and life after modifiers.
Hone by Fire retains the original target for its durability counter.
Peer Beyond and Hide in Bush exercise [Stealth 1–4](https://rules.gatcg.com/glossary/keywords-and-abilities#stealth)
during combat. Escharotomy, Another Round and Restorative Flame check
[Recover 1–2](https://rules.gatcg.com/glossary/game-terms#recover)
and the amount actually recovered.

[Lost in Thought, 17 May 2024](https://api.gatcg.com/cards/lost-in-thought)
allows a declared X of zero and fewer than X qualifying cards. Slime
Eruption permits any number of Fire Slimes and up to two others in one
selection. Gather Slimes counts revealed Slimes after the reveal and
puts the rest on the bottom even if none qualify. Rictus Tiding treats
an empty sum as zero. Redirect Orbit checks that the shuffle produces
the same deck after restoring a saved match.

### Death, retargeting and delayed choices

[Dies 1–1.2](https://rules.gatcg.com/glossary/game-terms#dies) concerns the
move of a unit from the field to the graveyard. Fireworks Display replaces
that proposed move for the chosen player, including the first lethal point
and later destruction that turn. Eminence in Fury and Guan Yu read the
unit's characteristics and controller at departure. Tests distinguish
ownership, a borrowed ally, the opposing controller, an earlier death,
a direct banishment and combat damage. Emptying memory in response
prevents the optional level-up and damage.

[Triggered Abilities 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
distinguishes a trigger from an activated ability. Redirect Flow rejects an
activated ability and a card activation, then either leaves a valid trigger
unchanged or chooses a legal replacement target. Stargazer's Portent
copies the first [Starcalling activation, rules 1–6](https://rules.gatcg.com/glossary/keywords-and-abilities#starcalling)
of the turn. Changing the copy's target leaves the original intact under
[Copy 5–5.1](https://rules.gatcg.com/game-mechanics/game-mechanics-copy).
[Angelic Channeling, 27 March 2026](https://api.gatcg.com/cards/angelic-channeling)
associates each delayed trigger with its own group of banished cards.
The tests restore the match, distinguish levels two and three and the
opposing champion, order simultaneous triggers and verify both deck ends.

### Attack declarations, intent and combat termination

[Effects Stack 2–3](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-effects-stack)
and [Attack Declaration 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attack-declaration)
govern Eminent Lethargy. Ending combat banishes an activation below it.
Outside combat that activation resolves. Both players pay the added cost
for each subsequent declaration that turn. Peaceful Reunion forbids
declarations for its controller and the selected player until the
controller's next turn. Its restriction checks the current turn only.

[Calamity Cannon's 16 August 2026 erratum](https://api.gatcg.com/cards/calamity-cannon)
uses “wielding”. [Functional Weapons 1–1.1.1](https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-functional-subtypes)
requires a loaded Gun. The first qualifying attack of the next turn gets
the modifier directly under [Continuous Effects 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects).
No trigger is added. The tests use two Steel Slugs, an earlier Sword or
ally attack, the current turn and a later turn. Ingress of Sanguine Ire,
Righteous Retribution and Vainglory Retribution use the same duration,
including the unarmed condition and the amount actually prevented.

[Intent 2–4](https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-intent)
and [Damage Step 3.1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-damage-step)
include copies created during combat in the attack. Intent 2.1 distinguishes
copies from physical cards. For repeated Meteoric Volley the engine applies
[Copy 1.4–1.5 and Copying Objects 1, 3 and 5](https://rules.gatcg.com/game-mechanics/game-mechanics-copy)
while a copy persists. A second Volley can copy that intent. This is a local
interpretation of the two sections. All copies cease to exist at combat end.
Birefringence uses [On Hit 3](https://rules.gatcg.com/glossary/keywords-and-abilities#on-hit)
and [Hit 2–3](https://rules.gatcg.com/glossary/game-terms#hit).
The granted ability is absent from the fresh copy. Declining, preventing
all damage, a new target and an illegal opposing intent are covered.

### Playing a card from another effect

The declaration and payment checks above also apply to searches with a
separate play instruction. [Searching and Finding, General Rules 2–5](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding)
uses the legal cards to determine whether the search may fail. An ineligible
public card cannot force a private find. Removing an ineligible card does
not turn an unfiltered search into a filtered search.

The engine shares the enumeration of modes, numbers and targets with legal
command discovery. For a mandatory play, it checks the full finite set until
it finds a possible declaration. The command list may limit its examples.
The eligibility check never uses that limit. It leaves unsupported or
unbounded choices open if the missing value can affect legality. It does
not sample random choices. The selection, declaration and payment tests
restore the suspended resolution from JSON and submit public commands.

- [Card Activation, General Rules 1.3–1.9](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
  and the [Diao Chan ruling of 2 March 2025](https://api.gatcg.com/cards/diao-chan-enchantress)
  require the modified reserve price in glimmer and all other costs.
  The Enchantress tests include revealed and private Reaction Spells,
  a missing ally, a missing activation for any X and Y, an unavailable
  mode, and a required Chessman sacrifice. A successful Freezing Gambit
  pays both costs. The effect activation tests also move a payment between
  selection and announcement and verify that the subsequent draw occurs.
- [Card Materialization, General Rules 3.1–3.4](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-materialization)
  and [Cost, General Rules 5–9.2](https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost)
  require Floating Memory first and X equal to zero when a variable base
  price is waived. The materialization suites check an unavailable mode,
  two required distinct targets, a number above the bot's default limit
  and a waived X. A three-card instruction can afford only two. Both
  orders of ordinary and Floating Memory spend each resource once and
  continue past the third card without another decision.
- The [Sealed Blade ruling of 27 December 2022](https://api.gatcg.com/cards/sealed-blade-doa)
  applies to additional costs. An extra memory cost also requires Floating
  Memory. A non-memory addition prevents payment. Dragon's Dawn cannot
  spend the same Fire card twice. Its graveyard selection can be checked
  before sampling memory. A later selection that depends on a randomly
  banished card cannot be previewed. The preview tests check the random
  source and the committed state independently.
- The contribution tests combine counters, sacrifices and Floating
  Memory. The Clarent, Reimagined tests use the printed wording in the
  22 August 2026 catalog, including the second optional Sword. The
  [current Index entry](https://api.gatcg.com/cards/clarent-reimagined)
  lists only Clarent, Sword of Peace. This is a catalog version difference.

### Return to the Depths

[Damage Prevention, General Rule 11](https://rules.gatcg.com/game-mechanics/game-mechanics-damage-prevention)
and [Triggered Abilities, General Rules 6–9 and 11](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
make the [Ciel bonus paragraph](https://api.gatcg.com/cards/return-to-the-depths)
a separate delayed trigger. The original resolution creates that trigger
only if the bonus applies. It watches the corresponding prevention effect
and requires at least three damage prevented. The player can decline the
omen when the trigger resolves. The tests cover combat and spell damage,
the threshold, a different champion, legal graveyard ownership, and a
level change after snapshot restoration. Splitting the original two
paragraphs increases the executable ability count by one without adding
a card or changing the printed text.

### Printed action speeds and response windows

[Timing and Permissions, Fast vs Slow 1–2 and Opportunity 1–3](https://rules.gatcg.com/game-mechanics/game-mechanics-timing-and-permissions)
distinguishes a response from a slow play. The August snapshot has three
null Action speeds. The official editions show
[Baleful Oblation, DTR 209](https://api.gatcg.com/cards/images/vmyiuir380.jpg)
at Fast speed and [Malevolent Vow, DTR 214](https://api.gatcg.com/cards/images/jvxht1sgi2.jpg)
and [Piercing Aetherfuel, DTR 130](https://api.gatcg.com/cards/images/46rvf6lr2d.jpg)
at Slow speed. The catalog uses the printed value only when that edition
is present and the Index omits the speed. The raw snapshot stays intact.
During an opponent's activation, the Baleful Oblation test checks both
the legal commands and direct submissions for all three cards.

### Mode selection and saved matches

[Triggered Abilities 5–5.2](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-triggered-abilities)
and [Card Activation 1.3–1.5](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation)
place announcement choices before payment. The synthetic random-mode
tests exercise the engine's declaration model independently of printed
cards. With a common declaration across modes, previews quote the price
without revealing a mode. A player cannot supply the random mode.
Only submission advances the random state. Previews remain unavailable
if the result determines a required variable, target or spell status.

The snapshot tests reject invalid source and attacker incarnations,
malformed previous Links, inconsistent weapon or loading history, invalid
turn owners and a second damage recipient detached from its original
damage event. A recorded source can have left play. The Palvor Sword,
Blastshot Pump, linked departure and attack duration tests also restore
valid choices before continuing play.

### Deluge with banished attack cards

[Abilities 4–7 and 10](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities)
and the [Ardus ruling](https://api.gatcg.com/cards/ardus-floodborne-deacon)
apply to each functional instance of Deluge. To count those instances,
the engine checks the affected label and functional zone before evaluating
a multiplier's variables. Otherwise an unrelated banished Spirit Blade:
Retribution can recursively request its own power. The Floodborne Swing
tests put two Retributions in the opposing banishment and check both the
intent and combat damage with and without Ardus.

### Static abilities with changing recipients

[Continuous Effects, Static Effects 1 and Layers 2.4–2.6](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects)
and [Pride 1–2](https://rules.gatcg.com/glossary/keywords-and-abilities#pride)
apply to the current set of allies. The Sun Quan tests first try to attack
with a disobedient Lavasoul Tiger, then resolve Training Session. The buff
allows the attack only when the level 2 player controls both allies.
The Spirit Blade: Retribution test derives the bonus with two copies and
four other banished cards. A modifier restricted to its own bearer cannot
add power to another card in the same collection.

The engine indexes possible static sources per immutable state and match
program. It checks the current zone, controller and required counters
before deriving a static effect's variables. Historical, bound and
linked collections still use their full object selection rules.
Conditions, layer dependencies and final eligibility are evaluated for
each derivation.

### Ordered defenders, costs and failed declarations

[Attack Declaration, General Rules 1 and 3, Declaring an Attack 1.3–4 and 2.3–5](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attack-declaration)
puts defender selection before payment. [Taunt 1–3](https://rules.gatcg.com/glossary/keywords-and-abilities#taunt)
and [Multistrike N](https://rules.gatcg.com/glossary/keywords-and-abilities#multistrike-n)
apply to each selection. The rulings for [Windstrike Soldier](https://api.gatcg.com/cards/windstrike-soldier)
and [Crosswind Cuts](https://api.gatcg.com/cards/crosswind-cuts) of 16 August 2026
require awake Taunt targets first. The tests choose a champion after
one or two such allies, reject the reverse order and check combat.
The [Tweedledum ruling of 4 December 2025](https://api.gatcg.com/cards/tweedledum-rattled-dancer)
also requires the opponent to respect Taunt. The defender decision,
attacker payment and saved game retain the selected order.

[Attacking and the Combat Phase, General Rules 1.5](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attacking-and-the-combat-phase)
requires payment for a declaration. Mechanized Smasher reveals distinct
Wind cards before the attacker pays Hailfinch's tax. Quoting the attack
does not pay either cost. The delegated payment test switches seats,
restores the pending decision and checks both players' legal commands.
If a response such as Eminent Lethargy leaves no legal declaration after
an attack activation resolves, the engine uses the failed declaration
path. It removes the attack from intent without refunding activation
costs. This applies the general payment rule and the failure case in
[Command 2.1–2.2](https://rules.gatcg.com/glossary/keywords-and-abilities#command).
The response test leaves one, two or four cards available for payment.
Declaring an Attack 1.4 requires an attempt even when a declaration
cannot succeed. With Command the Hunt and Tariff Ring, declining a tax
after an opponent chooses Tweedledum's defender satisfies that requirement.
The attacker keeps its cards and remains awake. A separate engine fixture
gives a Chessman the same delegation ability. Declining a tax after March
On resolves clears the intent and restores Opportunity. The earlier cost
to activate March On, including resting the Chessman, stays paid.

### Who makes the decision

[Costs and Memory, General Rules 1](https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-costs-and-memory)
requires reserve payment from hand. Pendant of Accrual tests the payment
before recollection with no cards, insufficient cards, and enough cards.
Even a one-command limit must expose a valid payment. For Fight for the
Crown the acting player chooses from their own allies. Both the projected
choices and command enumeration use the controller of the current choice.

[Damage Restrictions 1](https://rules.gatcg.com/game-mechanics/game-mechanics-abilities/abilities-restriction-abilities)
requires a champion. The damage check is false while Dante is absent
between a failed upkeep and the loss check. Bloodseeker Magus in the
graveyard exercises this case. The mastery-source tests interleave two
programs with the same mastery name and different Spell subtypes to
check that Spellshroud sees the source from the correct program.

### When a temporary bonus is calculated

[Continuous Effects, Instanced Effects 1–2 and Layers 1–2](https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-continuous-effects)
distinguishes the set of affected objects from dependencies between
modifiers. [Discordia's two rulings of 27 December 2022](https://api.gatcg.com/cards/discordia-harp-of-malice)
fix X at resolution, using the last known counters if the harp has left.
The tests add a song before or after resolution, destroy the harp in
response, and restore the game after the end-phase banishment but before
the transfer expires. Distilled Atrophy also uses one X for both instructions.

The compiler marks quantities calculated by a resolving instruction
with `amountTiming: "resolution"`. For Chill to the Bone, Flamebreak
Chorus and Crystallized Anthem the interpretation is that the reduction,
level bonus and sets of six are calculated at that instruction. Tests
then remove a phantasia, raise the champion's level or add sheen. The
original modifiers persist. A delayed ability calculates the amount
when that ability resolves. Other effects can still read their input in
the relevant layer, including the dependency cases in
`characteristic-layers.test.ts`.

### Player loss during a Pantheon turn

[Ending the Game, rules 5 and 7–9](https://rules.gatcg.com/general-rules/general-rules-ending-the-game)
keeps pending effects with legal targets in progress. If the turn player
loses, the game proceeds to the End phase after those effects resolve.
The original seat still determines turn order. A four-player game with
seed 36101 stopped on turn 31 when the last player in seat order lost and
the first seat was already out. The final pass now starts seat two's turn.
`game-ending.test.ts` repeats that transition from a saved End phase.

[End of Combat Step, rule 1](https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-end-of-combat-step)
also applies when the turn player leaves during combat. The test resolves
the pending leave triggers, checks that the defender loses its combat role
and verifies the next turn. If only a defender leaves, combat continues.

[Concession, rules 1–4](https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/concession)
allows a player to leave during a choice. The rules do not specify a
default answer for every suspended instruction or assign a new first
player during setup. The engine skips departed seats during setup and
gives the first remaining seat the opening draw. During play it treats
optional actions and payments as declined, retains the existing order for
mandatory replacements and skips selections that the departed player
cannot make. It preserves independent instructions and other players'
choices. `pregame.test.ts`, `game-ending.test.ts` and
`each-opponent-selections.test.ts` cover First Boon, retaliation, optional
draw, a required hand choice and simultaneous private choices.

## December 2026 rules review

The checkpoint `December 2026 target legality and loss of Link` covers the
[16 December clarification](https://rules.gatcg.com/changelog.md). The publisher
corrected "all" to "any" in both sections. Earlier cached copies still show the
old wording. The importer checks both pages before it replaces the mirror.

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/state-based-checks-and-effects.md — General Rules 1–2.a and Types of Checks 1–11",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-resolution.md — Checking Resolution 1.a–d.i.1",
    "https://rules.gatcg.com/glossary/game-terms.md — Linked / Linked to 1–2",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Link 1, 4–5 and 7"
  ],
  "behaviorConstraints": [
    "Validate targets before a player gets Opportunity and again at resolution. Losing any required target stops the entire effect. Losing an optional target leaves the other effects intact.",
    "Check the champion level and lineage at resolution. Clear a source after its last pending instance. Remove illegal instances before checking links.",
    "A link runs in both directions between its endpoints only. When the source loses Link, end its own connection and preserve incoming connections, counters and identity. A source that still has Link must have a legal host."
  ],
  "testImplications": [
    "Vascular Collapse loses one required target. Verdigris Decree loses an optional target. Check the surviving object in each case.",
    "Activate linked objects A to B to C and remove Link from B. Check B and A after snapshot restoration. At cleanup B regains the ability without a host. B and then A leave.",
    "Remove B while another activation targets B. Check the pending activation, its source and A in order."
  ],
  "ambiguities": [
    "For the separate Link Shield substitution, see the December 17 destruction and sacrifice checkpoint."
  ]
}
```

The target checks run in `procedures/effects/stack-targeting.test.ts` and the
named card suites. `rules/state/state-based-order.test.ts` covers earlier passes.
`game/linked-collection.test.ts` exercises the Link cases. The new
`object-link-ended` event clears the old host reference without a zone move.

### Song deck registration

```json
{
  "citations": [
    "https://rules.gatcg.com/general-rules/general-rules-format-conventions.md — Standard Constructed Rules 4.a.i",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-unlockable-decks.md — General Rules 1–4 and Song Deck 1–2",
    "https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost.md — General Rules 1.c and 4",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-costs-and-memory.md — General Rules 3–4",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Casella Sings 1.a–b"
  ],
  "behaviorConstraints": [
    "Require an unlock from the registered deck. Use one private, unordered Song deck per player with up to four distinctly named Songs. Count each sideboard Song as three points.",
    "Activate a copy only when allowed. Pay the Aria cost from the champion. Never treat an absent Aria cost as zero."
  ],
  "testImplications": [
    "Reject a missing unlock, duplicate name, fifth Song, wrong zone and excess sideboard points. Check private views and snapshot restoration in procedures/game-flow/pregame.test.ts."
  ],
  "ambiguities": []
}
```

Checkpoint `December 2026 Song deck and activation`

```json
{
  "citations": [
    "https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-supertypes.md — Unlockable 1–2",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-copy.md — General Rules 1–2 and 6",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Casella Sings 1, On Premiere 1, Empower 1–3 and Inherited Effect 1–2",
    "https://rules.gatcg.com/glossary/game-terms.md — Label Keywords, Finale"
  ],
  "behaviorConstraints": [
    "Select up to one Song each time. Activate a temporary copy from that private zone. The original stays in the deck and turns face up only on success.",
    "Use the controller and the name at activation for On Premiere. Count earlier activations even after their copies cease to exist. Check Finale during resolution.",
    "Pay all costs before completing the activation. Replacing Empower with Aria excludes the original benefit."
  ],
  "testImplications": [
    "Exercise direct activation, opposing deck, decline, insufficient payment, snapshot before payment, repeat use, separate names, repeated activations in one resolution, and privacy.",
    "Exercise all seven indexed Songs in candidate matches. Count separate damage instances and check that a shield still works after the Song copy ceases."
  ],
  "ambiguities": []
}
```

The registration tests are in `procedures/game-flow/pregame.test.ts`.
`procedures/effects/song-deck.test.ts` exercises player commands, payment
preview, private state and copy lifetime. `packages/cards/src/candidate-songs.test.ts`
uses the generated draft definitions. They remain outside the released registry.
A successful catalog compile does not prove a card's behavior.

The rules audit treats relative and absolute links to the same official rule as
equivalent. The link text, destination path, fragment, and other hosts remain
part of the fingerprint. See `scripts/rules-audit-units.test.js`.

Checkpoint `December 2026 Active Memory and cost payment`

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Active Memory 1–3 and Floating Memory 1–3",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-costs-and-memory.md — General Rules 1–4",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation.md — General Rules 1.7–1.8"
  ],
  "behaviorConstraints": [
    "Declare all field sacrifices and graveyard payments together. Check the source, payment method and amount before paying any random remainder.",
    "Remove one Aria counter per unit from the champion. A zero payment must not emit a counter change."
  ],
  "testImplications": [
    "Activate a card and an ability. Materialize with both methods and with one remaining random unit. Compare the preview, legal commands and committed payment.",
    "Check duplicate abilities, wrong controller, forbidden sacrifices and the rule that permits only Active Memory. Check RAM Droid's death trigger and Powercell creation."
  ],
  "ambiguities": []
}
```

The keyword suite in `rules/abilities/keyword-effects.test.ts` exercises payment
records. `commands/memory-cost-preview.test.ts` and
`commands/printed-memory-card-preview.test.ts` use player commands. The
card tests are in `candidate-active-memory.test.ts` and `candidate-songs.test.ts`.
They also verify that previews do not mutate the match or reveal random choices.

Checkpoint `December 2026 Extra turns`

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-extra-turns.md — General Rules 1, 2 and 2.1",
    "https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-supertypes.md — Regalia 4"
  ],
  "behaviorConstraints": [
    "Advance through granted turns in reverse grant order. Resume normal play at the next seat after the last normal turn.",
    "A delayed trigger for a player's next turn follows that player even if a grant changes the expected turn number."
  ],
  "testImplications": [
    "Grant turns to both players. Give the first recipient a new turn and save the game during the grant sequence. Verify the next normal player after restore.",
    "Use a time counter to pay Time Dilation's sacrifice. Check both the Regalia replacement and the resolving action's banishment."
  ],
  "ambiguities": []
}
```

See `procedures/game-flow/extra-turn.test.ts`, `kernel/engine.test.ts` and
`packages/cards/src/candidate-time.test.ts`. The normal seat order also
governs Opportunity, so these grants do not reorder the seats.

Checkpoint `December 2026 Marks and element permissions`

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/game-terms.md — Marked 1–2 and Element 3",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Exalted Resonance 1–2",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-properties-and-states.md — General Rules 1–4",
    "https://index.gatcg.com/edition/moles-mark-cbl — printed On Enter and Class Bonus"
  ],
  "behaviorConstraints": [
    "Clear Marked before Opportunity at the start of the object's controller's next turn. Do not equate Marked with damage.",
    "Count damage by recipient and zone incarnation. Apply the first-damage replacement once per marked object each turn.",
    "For Exalted Resonance, allow another active player to satisfy the Exalted requirement. Keep the card's other elemental requirements."
  ],
  "testImplications": [
    "Mark a non-unit on each side. Save and restore before changing turns. Check both marks expire on the correct turn.",
    "Check Hunter's Mark across two targets, and a unit that took damage before being marked. Verify the source controller receives Mole's Mark's Glimpse.",
    "Cast Statius with and without Fire. Verify Divergent Horizon draws into memory and the cost increase expires."
  ],
  "ambiguities": [
    "The Index provides no separate ruling for Mole's Mark. The definite article links the triggered ability to the mark from that instance. The first damage is counted per recipient."
  ]
}
```

See `candidate-marked.test.ts` and `rules/abilities/keyword-effects.test.ts`.
The engine stores the source that applied the mark. A zone change clears
both the state and the source reference.

Checkpoint `December 2026 Face-up boons and devotion`

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/game-terms.md — Devoted To 1–2",
    "https://rules.gatcg.com/general-rules/general-rules-card-types/card-types-boons.md — General Rules 3 and 6",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-properties-and-states.md — Properties and states of players — Devoted"
  ],
  "behaviorConstraints": [
    "Count only face-up boons in the player's Pantheon. Two matching boons confer devotion, including the specific named match when a card requires one.",
    "A face-up boon cannot be bestowed again."
  ],
  "testImplications": [
    "Bestow zero, one and two matching or different boons. Use both general and Faust-specific conditions. Try to bestow a resolved boon again."
  ],
  "ambiguities": [
    "The catalog does not have a dedicated God or Aspect field. Verify the printed name convention on every import."
  ]
}
```

`candidate-pantheon.test.ts` runs three-player matches with isolated boon
effects and the new card definitions. All 75 current boon names follow the
Lesser or Greater Boon of <name> form. The printed suffix identifies the God
or Aspect. An unrecognized name does not count.

Checkpoint `December 2026 Adjusted die results`

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/die-results-d-effects.md — Die Results 1–3, especially 2.1.1 and 2.1.2",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-types-of-effects/types-of-effects-replacement-effects.md — order and sequential application",
    "https://index.gatcg.com/edition/greater-boon-of-rakko-cblp — the two effects of Greater Boon of Rakko"
  ],
  "behaviorConstraints": [
    "Roll once for each die as its instruction resolves. The affected player orders applicable replacements. The controlling player can increase, keep, or decrease each roll without clamping.",
    "Use the final value for each trigger and for the total. Preserve the original roll separately for audit."
  ],
  "testImplications": [
    "Check separate and combined rolls, repeated values, both limits, snapshot recovery, branch thresholds, turn limits and different controllers."
  ],
  "ambiguities": []
}
```

`src/rules/general/dice.test.ts` covers an original [6, 1] becoming [7, 0], modified fours, repeated values and two players applying changes to both dice. `packages/cards/src/candidate-dice.test.ts` exercises Surgeblade, Unstable Bot, Klutzy Waiter, Avarita's Mire and the printed Rakko boons. The existing card catalog uses dice only in damage, counter, bind, and branch instructions. New dice-bearing instruction shapes must support suspension before they can be released.

Checkpoint `December 2026 Pre-game actions and Spirit Dissonance`

```json
{
  "citations": [
    "https://rules.gatcg.com/general-rules/general-rules-starting-the-game.md — Standard steps 1–6 and Pantheon steps 1–6",
    "https://rules.gatcg.com/general-rules/general-rules-starting-the-game/pre-game-actions.md — General rules 1–2, Pre-shuffle 1 and Champion Reveal 1",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Spirit Dissonance 1–2",
    "https://www.gatcg.com/article/asphodel-cantabile-release-notes — Spirit Dissonance"
  ],
  "behaviorConstraints": [
    "Validate deck construction first. Resolve main-deck starts before shuffling, then material-deck starts before champion reveal. A change to the deck at this point does not change the registered deck.",
    "Each first-main-phase trigger sees the actual main phase event. All instances of Spirit Dissonance share one claim for the game. Choose privately from hand or memory before moving each card to its owner's deck bottom."
  ],
  "testImplications": [
    "Check illegal starting decks, duplicate Spirits, ownership, declines, timing, repeat attempts, the first draw in Pantheon, shared triggers and restoration between different players' secret choices."
  ],
  "ambiguities": []
}
```

`src/procedures/game-flow/pregame.test.ts` validates a registered 60-card deck and subsequent 59-card shuffle, plus three-seat first-phase order. `packages/cards/src/candidate-spirits.test.ts` plays all three printed Dissonant Spirits and Spirit of Trials with The Looking Glass. The program's available rules determine whether the pre-shuffle window exists. No private selection is required to pass that window. A host should use the same match program for every deck in an event to avoid exposing changes to its available card pool.

Checkpoint `December 2026 Compiled and Program links`

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/game-terms.md — Compiled 1–3",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-properties-and-states.md — Properties and States of Objects",
    "https://rules.gatcg.com/glossary/game-terms.md#marked — Marked",
    "https://rules.gatcg.com/glossary/keywords-and-abilities — Inherited Effect 1–2 and Link",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-abilities — General Rules 5–7",
    "https://www.gatcg.com/article/asphodel-cantabile-release-notes — Compiled"
  ],
  "behaviorConstraints": [
    "Compilation applies to a particular card while it is in banishment. Only its owner has this permission. All other activation requirements, including speed, costs and link declarations, still apply.",
    "A card moving to the stack or graveyard leaves its compiled state behind. An ordinary banishment and a materialization payment cannot confer compilation.",
    "Linked objects observe each new relationship once on either end. A reference to the linked ally or weapon selects the partner without a target choice."
  ],
  "testImplications": [
    "Check owner and opponent, hand and memory, zero through two cards, legal declarations, activation preview, serialization and extra costs. Resolve actual on-enter, on-attack, death, damage and recollection events.",
    "Check the printed class, champion and speed conditions, order a multi-part payment and show the dynamic effects on multiple hosts and linked objects."
  ],
  "ambiguities": []
}
```

`candidate-compiled.test.ts` and `candidate-programs.test.ts` exercise 46 cases through production commands on the isolated December definitions. The preceding Marked checkpoint covers the other new object state. `veltech-armiger.test.ts`, `outfitted-ravager.test.ts`, `stabilizing-bladecore.test.ts` and `nightframe-hounds-bike.test.ts` cover existing cards. A fast action and a permanent with Fast Activation both trigger the Bike. Its protection applies to two matching activations with a third, unrelated target. Coverage for these rules does not admit the draft set, grant image rights or certify other card paragraphs.

Checkpoint `December 2026 Bulwark and champion attacks`

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-counters.md — Bulwark 1–4",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attacking-and-the-combat-phase.md — Attacking and the Combat Phase 1.c.i–iii"
  ],
  "behaviorConstraints": [
    "Allow a champion to wield a weapon to qualify when the resulting attack has positive power. Preserve its own power and resolving Attack card paths.",
    "Bulwark protects non-unit objects and removes exactly one counter per positive combat damage event, including unpreventable combat damage. A zero event or a noncombat hit leaves the counter alone."
  ],
  "testImplications": [
    "Check the same declaration in legal commands, declaration preview, payment preview and execution. Check for no state change on rejection.",
    "Use a Siegeable domain with two counters and three attackers. Test unpreventable, zero and noncombat branches independently."
  ],
  "ambiguities": []
}
```

`attack-legality.test.ts` replaces the previous unconditional weapon exception. The original implementation accepted a zero-power weapon for both an unpowered and a zero-power champion. `siegeable-damage.test.ts` also caught a spurious zero-damage replacement. After the changes the combat, replacement, attack-command, counter and kernel tests passed.

Checkpoint `December 2026 Private zones, ordering and finding`

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/ordering-cards.md — Ordering Cards 1–5",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding.md — Searching and Finding 1–5",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/tracking-information.md — Tracking Information 1–3.1"
  ],
  "behaviorConstraints": [
    "Keep the order private when several cards move to a private deck. Random placements hide the order even from the owner. Count from one and collapse missing positions. Leave the card in place if its host zone no longer exists.",
    "A search may fail to find a matching private characteristic. Visible matches and unrestricted exact counts are compulsory. A private look cannot enable a public characteristic trigger on a private-to-private move."
  ],
  "testImplications": [
    "Resolve Cosmic Focus and Trine Recursion with short decks and both players as owners. Separate hidden and revealed transfers, viewer-specific observations, random replay and invalid positions.",
    "Check Incarnate Majesty against both possible source zones, including simultaneous public and private matches."
  ],
  "ambiguities": []
}
```

Covered by `cosmic-focus.test.ts`, `trine-recursion.test.ts`, `advent-of-the-stormcaller.test.ts`, `incarnate-majesty.test.ts`, `zone-operations.test.ts`, `tracking-information.test.ts`, `searching-rules.test.ts`, `reveal-until.test.ts` and `move-partition.test.ts`. Same-zone placement preserves the original incarnation.

Checkpoint `December 2026 Shared payments for card activation`

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation.md — Card Activation 1.7–1.8.3",
    "https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost.md — Parts of a Card, Cost 1–11",
    "https://index.gatcg.com/edition/azraels-sacrifice-pd-hmo"
  ],
  "behaviorConstraints": [
    "The next active player may contribute first. The controller pays the remaining reserve cost last. Contributions use the announced price and respect ownership and a waived cost.",
    "Keep all reserve choices private. Publish the activation and payments together only if all costs are paid."
  ],
  "testImplications": [
    "Activate Azrael’s Sacrifice at cost four, three and zero. Exercise all four players, failed contributions, an effect-granted activation, simultaneous sacrifices and a save and restore while paying."
  ],
  "ambiguities": [
    "For a mandatory effect, use the December 17 effect activation declarations checkpoint as well. A request to contribute is an available action until the payer declines."
  ]
}
```

`candidate-shared-reserve.test.ts` covers the December payment change. The engine uses `shared-reserve.ts` in activation and decision handling. The activation preview, legal commands, runtime and restored game use the same price and eligible payment sources. See `2026-12-17 effect activation declarations` for the other activation cases. The concession tests recheck a pending cost after a previous contributor, the next payer or the controller leaves. They verify the balance, hidden choices, restoration, and stale answer rejection.

Checkpoint `December 2026 Cost types and payment order`

```json
{
  "citations": [
    "https://rules.gatcg.com/general-rules/general-rules-parts-of-a-card/parts-of-a-card-cost.md — Cost 1–11",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards/playing-cards-card-activation.md — Card Activation 1.7–1.8.3"
  ],
  "behaviorConstraints": [
    "Apply setting effects before modifiers. Remove the cost last and clamp at zero. Pay nonrandom units before random units of the same cost. Aria comes from the champion."
  ],
  "testImplications": [
    "Use separate reserve, memory and Aria fixtures, including an explicit waiver and modified costs."
  ],
  "ambiguities": []
}
```

Verified in `cost-rules.test.ts`, `activation-payment.test.ts`, `structured-memory-payment.test.ts`, `payment-contributions.test.ts`, `stack-copy.test.ts`, `candidate-songs.test.ts` and `candidate-shared-reserve.test.ts`. See the existing printed card parts and Active Memory checkpoints for variable costs and mixed payment.

Checkpoint `December 2026 Default play zones`

```json
{
  "citations": [
    "https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-hand.md — Hand 4",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-game-zones/game-zones-material-deck.md — Material Deck 3",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-playing-cards.md — Playing Cards 1"
  ],
  "behaviorConstraints": [
    "Activate from the hand, materialize from the Material Deck and bestow from the Pantheon unless another rule grants permission. Only shuffle a deck when instructed."
  ],
  "testImplications": [
    "Verify ordinary play, rejected origins and explicit location permissions. Confirm the Material Deck remains a single collection independent of Main Deck shuffle."
  ],
  "ambiguities": []
}
```

The three origin checks are in `activation.ts`. `initialize.ts` and `pregame.ts` put the Material Deck in one pile without shuffling it. See `play-legality.test.ts`, `pregame.test.ts`, `candidate-pantheon.test.ts`, `candidate-spirits.test.ts` and `candidate-compiled.test.ts`.

Checkpoint `December 2026 Keyword clarifications`

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Aenean Progression 1–2",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Kindle N 1",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — On Hit 3",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — On Leave 1"
  ],
  "behaviorConstraints": [
    "Count resolved Aenean Progression cards, limit Kindle to eligible Fire cards, and use the intents and weapons wielded in combat for On Hit. Leaving the field is the trigger for On Leave."
  ],
  "testImplications": [
    "Check the keyword registry and combat damage and leave events, including the end-of-combat boundary."
  ],
  "ambiguities": []
}
```

The wording and numbering changes preserve the existing behavior. Verified `keyword-effects.test.ts`, `named-trigger-keywords.test.ts`, `end-combat-step.test.ts`, `combat-conditions.test.ts`, `stack-copy.test.ts` and `kindle-activation-preview.test.ts`.

Checkpoint `December 2026 Types and subtype filters`

```json
{
  "citations": [
    "https://rules.gatcg.com/glossary/type-list.md — Supertypes",
    "https://rules.gatcg.com/glossary/type-list.md — Subtypes",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Kindle N 1"
  ],
  "behaviorConstraints": [
    "Distinguish Unlockable from a subtype. Recognize Song, Signature and Program. Keep element, supertype, state and name predicates separate from subtype predicates.",
    "Check the Index faces and glossary together, including nested filters on granted abilities and payment conditions."
  ],
  "testImplications": [
    "Compile both catalogs. Reject unknown subtype filters. Verify the resulting behavior using active and candidate card tests."
  ],
  "ambiguities": []
}
```

Both release and preview now validate nested predicates against the synchronized glossary and indexed card types. `subtype-filters.test.ts` also accepts glossary-only values such as Shenju. `candidate-cards.test.ts` verifies Unlockable. `gearstride-academy.test.ts`, `seasoned-shieldmaster.test.ts`, `argus-allseeing-giant.test.ts` and `yuan-shao-crown-general.test.ts` catch false subtype requirements. `ritai-stablemaster.test.ts` and Gearstride cover activation-only grants in preview and play.

Checkpoint `December 2026 Card Links and Paradise errata`

```json
{
  "citations": [
    "https://www.gatcg.com/article/asphodel-paradise-release-notes — Errata, Blightheart Penitent and Camil, Basked Abundance",
    "https://rules.gatcg.com/glossary/keywords-and-abilities.md — Link 1–7",
    "https://rules.gatcg.com/glossary/game-terms.md — Last-Known Information 1–3 and Linked / Linked to 1–2",
    "https://index.gatcg.com/edition/virgilian-prime-rec-mst-csr",
    "https://index.gatcg.com/edition/evil-claw-malacoda-cbl"
  ],
  "behaviorConstraints": [
    "Check the Elysian restriction when announcing the ability. Refusal cannot pay costs or advance cascade.",
    "Capture direct Links just before field departure. Count the eligible Programs then, and follow a broken item Link only into its next zone. Each player receives their own item.",
    "A Link moved between hosts keeps the object on the field. A Program without the host named by its entry instruction cannot be redirected to another ally."
  ],
  "testImplications": [
    "Check both players and change Elysian control in response. Restore the state after Camil leaves. Move a broken Link again in response and verify it stays there.",
    "Check the class and champion bonuses, one and two Links, death with zero through two eligible Programs, the entry and both choices on Virgilian Prime, and payment with an unrelated Program."
  ],
  "ambiguities": [
    "The explicit Link destination is mandatory. If that field object has left, the entering Program has no eligible choice and is sacrificed at the next state-based check under Link 2.2 and 5. This is a general rule application, not an individual Index ruling on Virgilian Prime."
  ]
}
```

The Index still has the original printed paragraphs for both Paradise allies. The compiler preserves those paragraphs and implements the publisher's correction. The suites in `cards/PRD/allies` check the activation condition and the fate of a formerly linked item. The candidate tests in `candidate-virgilian.test.ts` and `candidate-link-thresholds.test.ts` exercise the compiled definitions in the local engine. The candidate registry remains separate from the released registry.

Checkpoint `December 2026 Opening draws and attack eligibility`

```json
{
  "citations": [
    "https://rules.gatcg.com/general-rules/general-rules-starting-the-game — 5–6",
    "https://rules.gatcg.com/general-rules/general-rules-ending-the-game — 2, 5–6",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-turn-order/turn-order-combat-phase/combat-phase-attacking-and-the-combat-phase — Attack 1.c",
    "https://rules.gatcg.com/game-mechanics/game-mechanics-miscellaneous-topics/searching-and-finding — 1–5"
  ],
  "behaviorConstraints": [
    "Resolve opening draw losses before giving the first player Opportunity. Simultaneous losses end in a draw.",
    "An attacker needs positive power at declaration. A private search with a condition can fail to find a card."
  ],
  "testImplications": [
    "Check either seat short and both seats short, then restore and inspect the completed result.",
    "Exercise the conditional power and reduction effects before selecting an attack. Check the owner’s private Force Load search and decline the optional selection."
  ],
  "ambiguities": []
}
```

The opening draw tests cover the transition from setup to a completed game. The Cerulean, Spotter, Lash, Vow and Attune with Flames scenarios now check legal attack choices. Force Load includes a search with no card chosen.

### December 11 change to Clarent

The [December update](https://www.gatcg.com/article/ban-and-restricted-december-11th-2026)
reduced the cost of Clarent, Reimagined to one memory. The Lorraine payment
can use Clarent, Sword of Peace. `commands/effect-play-legality.test.ts`
uses Prismatic Edge for the two-memory examples. It verifies that the named
Sword alone pays for Clarent and that Training Sword stays in the material deck.
