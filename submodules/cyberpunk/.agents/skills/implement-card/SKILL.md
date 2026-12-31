---
name: implement-card
description: Step-by-step playbook for implementing any Cyberpunk TCG card (Legend, Unit, Program, Gear) in the engine. Covers loading rules context, understanding the card definition, verifying engine support, writing tests, running them, and opening a PR. Always loaded when implementing or testing any card. Self-updates after each PR via the retrospective step.
---

## MANDATORY PREPARATION

Before doing any substantive work, run `./.agents/skills/cyberpunk-tcg-rules` (or `./.codex/skills/cyberpunk-tcg-rules`) and keep its glossary in context for the full task. Load the matching reference files for every mechanic the card touches.

---

# Implement a Card

- `CARD_TYPE` = one of `legends`, `units`, `programs`, `gear`
- `CARD_FILE` = the card's file stem (e.g. `v-corporate-exile`, `jackie-welles-pour-one-out-for-me`)

---

## Step 1 — Load context

1. Run the `cyberpunk-tcg-rules` skill and keep the full glossary in context.
2. Use the chapter map in the rules index to read the relevant parts of the numbered comprehensive rules. Use chapters 4 and 11 for Gear and keyword rules, 6 for Gigs, 7–9 for setup and combat, and 10 for effects. Check the [official preview](https://cyberpunktcg.com/blog/set-2-mechanics) for Chrome and Breach until they appear in the numbered rules. Keep unapproved preview records out of the playable pool.
3. For a new release, run the scraper and check the whole artwork review list. In tools/parser, use `pnpm run prepare:cards --out <new-directory> <slug> ...` to stage supported legal definitions. Review the English sibling, registry and parsed effects. Preserve prior IDs, the free appearance and any existing translations. A new stage must never replace a hand-authored file.
4. Then read:
   - `packages/cards/src/cards/{CARD_TYPE}/{SLUG}.ts` — abilities, keywords, costs, power (one canonical file per card slug)
   - `packages/cards/src/cards/{CARD_TYPE}/{SLUG}.i18n.ts` — display text (name/displayName/rulesText/flavorText); generated from the catalog — card literals must NOT carry display text (the layout audit rejects it)
   - `packages/engine/src/cards/{CARD_TYPE}/{SLUG}.test.ts` — scaffold to fill in
   - A reference implementation of the same card type (see table below)

| CARD_TYPE  | Canonical reference test                                                |
| ---------- | ----------------------------------------------------------------------- |
| `legends`  | `packages/engine/src/cards/legends/goro-takemura-hands-unclean.test.ts` |
| `units`    | Nearest existing unit test with a similar ability shape                 |
| `programs` | Nearest existing program test with a similar ability shape              |
| `gear`     | Nearest existing gear test with a similar ability shape                 |

---

## Step 2 — Understand the card

From the definition file, identify every ability and classify it:

| Type                              | What to look for                                                               |
| --------------------------------- | ------------------------------------------------------------------------------ |
| **Card type**                     | `legend`, `unit`, `program`, `gear` — governs zones, timing, and fixture setup |
| **Power**                         | Present on Legends and Units; absent on Programs; on Gear it buffs the host    |
| **Keywords**                      | `GO SOLO`, `BLOCKER` → rules from the skill (Legends and Units only)           |
| **Triggered abilities**           | trigger event, `firstTimeEachTurn` limits, effects                             |
| **Static abilities**              | kind: `"static"`, duration, conditions, targets, value; no trigger             |
| **Classifications**               | e.g. `Arasaka`, `Merc` → may affect other cards' abilities                     |
| **Attachment target** (Gear only) | Which units or legends this Gear can attach to                                 |

Let card text override base rules wherever they conflict.

---

## Step 3 — Identify what engine support exists

**Before writing a single test**, grep for each ability's trigger/effect type in the engine to confirm it is already implemented. If it is not, implement the engine behaviour first, then write tests.

Places to check:

- `packages/engine/src/moves/` — move-level hooks
- `packages/engine/src/operations/` — effect primitives
- `packages/engine/src/types/game-events.ts` — existing event types
- `packages/engine/src/ability-executor.ts` — generic event-trigger pipeline (handles `firstTimeEachTurn` limits, binding resolution, optional effects, conditional effects); hooked into `play-card.ts` after the `cardPlayed` event

### Known engine patterns and gaps

- Under CR 11.12.2.2, only the Main Phase sale consumes the sale for the turn. Test both orders with an effect sale and preserve hidden identities from the deck.
- Use the shared Gig selector for counts. A min Gig has value 1 (CR 6.3.1). For a conditional replacement draw, use mutually exclusive conditions and cover both sides of the threshold. Register new “instead” text in the replacement inventory.
- Gear uses the default attachment under CR 4.10.1 even without reminder text. A textless promo can still grant power or pay a cost.
- Pin Legends in turn-choice fixtures that assume no available Call. New catalog fillers can add a legal Call and change the observed choice.

- **Event-typed triggers** (`cardPlayed`, `gigStolen`, etc.) are processed by `ability-executor.ts`. The `processEventTriggers(...)` call must exist in the relevant move handler — it is currently hooked into `play-card.ts`, `call-legend.ts`, `attack-unit.ts`, `attack-rival.ts`, and `resolve-attack.ts`. If a new event type needs triggering from a different move, add the call there.
- **`flip` triggers require `legendFlipped` processing**: `call-legend.ts` calls `processEventTriggers` for both `legendFlipped` (fires `flip` triggers) and `legendCalled` (fires `call` triggers) events, in that order. If a legend has a `flip` trigger, the `legendFlipped` event processing is what activates it — not `legendCalled`.
- **DSL event name vs. engine event type**: Card definitions use DSL event names (e.g. `cardAttacks`) that differ from engine `GameEvent` types (e.g. `attackDeclared`). The mapping lives in `EVENT_TYPE_TO_DSL` in `triggers/index.ts`. Direct triggers (`call`, `flip`, `defeated`) are matched directly by `matchTriggers` in `triggers/index.ts` via the targeted pass (switch cases). When adding new event-based triggers, add entries to these maps.
- **`defeated` trigger** (`cardDefeated` event): `resolve-attack.ts` emits `cardDefeated` AND calls `processEventTriggers` immediately after. `passesEventFilter` returns `true` for non-"event" triggers (play, attack, etc.) so they pass through after `matchTriggers` pre-selects them.
- **Bindings must be satisfied before costs are paid**: `processEventTriggers` skips any ability whose required bindings return no targets. Effects are also pre-checked for targets before costs are paid. This prevents unwanted spending when there is no valid target.
- **`ability.costs` is processed by `processEventTriggers`**: Spend costs are validated (card not already spent) and paid before executing effects.
- **`firstTimeEachTurn` limit** tracking lives in `TurnMetadata.abilityFiredThisTurn[]`; it is cleared by `resetTurnFlags` at turn end.
- **`evaluateCondition` for `targetValue: { value: "max" }`** compares the die's face value against `DIE_MAX_VALUES[die.dieType]` (the die type's structural maximum, not the current game-wide max).
- **`handleModifyGig`** clamps the result to `[1, DIE_MAX_VALUES[dieType]]`.
- **`playCard` effect from triggered abilities**: Creates a `chooseCardToPlay` pending choice. Resolve it with `engine.resolveCardToPlay(gear)`. The bound `attachTo` target is resolved eagerly and stored as `resolvedAttachToId` in the pending choice payload. New move `resolveCardToPlay` handles the resolution.
- **`hasAttachedCards: false` target filter**: The engine correctly handles this to find cards with NO attached gear. Used in bindings for "equip to unit with no gear" abilities.
- **`activated` trigger (spend abilities)**: Cards with `trigger: { trigger: "activated" }` and `costs: [{ cost: "spend" }]` are spend-activated abilities. These are NOT handled by `processEventTriggers` — they require the `activateAbility` move (`packages/engine/src/moves/activate-ability.ts`). The move validates the card is face-up (for legends), can pay costs, then executes the ability's effects. Test with `engine.activateAbility(card, abilityIndex)`.
- **`searchDeck` effect**: Creates a `searchDeck` pending choice. Resolve it with `engine.resolveSearchDeck(selectedCards)` (pass an array of card refs to add to hand, or `[]` to select nothing). The move validates selected cards match the target filter (card type, classifications, `maxCost`) and are within the look window. Non-selected cards are bottom-decked. The `resolveSearchDeck` move lives in `packages/engine/src/moves/resolve-search-deck.ts`.
- **Deck fixture for search tests**: Use `deck: 20` to ensure enough cards remain after the 6-card opening draw. Use `engine.patchState()` or `engine.judgeMoveCardToTopOfDeck()` to position specific cards at the top of the deck before activating search abilities.
- **`getLastActionLog()` may not return the expected log when a flip trigger fires searchDeck**: The `callLegend` → `flip` trigger → `searchDeck` pipeline emits multiple action logs (`move.callLegend`, then `move.searchDeck.reveal`). Use `engine.getEvents("actionLog")` and filter by `messageKey` instead of relying on `getLastActionLog()` for the call log.
- **`gigStolen` event triggers**: `resolve-attack.ts` now calls `processEventTriggers` for each `gigStolen` event after gig stealing. The event carries `sourceCardId` (the attacker). `passesEventFilter` handles `gigStolen` with `player` (friendly/rival based on `toPlayerId`) and `source: { selector: "self" }` (matches `event.sourceCardId` against the ability card's instanceId). The `moveGig` operation accepts an optional `sourceCardId` parameter.
- **`ifYouDo` + `removeFromGame` with `optional: true`**: When `removeFromGame` is the `doEffect` inside `ifYouDo` and has `optional: true`, the engine auto-executes it (removes the card). The `optional` flag does not create a player confirmation choice — it auto-resolves. The `ifEffects` then fire (e.g. `playCard` from trash).
- **Direct attack resolution requires 3 `resolveAttack` calls**: The flow is: (1) `resolveAttack()` (P1, offensive → defensive), (2) `resolveAttack({ as: P2, pass: true })` (P2, defensive → resolve), (3) `resolveAttack()` (P1, resolve: execute steal/fight).
- **`cardAttacks` trigger `target` filter (classifications, cardTypes)**: `passesEventFilter` checks the `target` property on `cardAttacks` triggers, filtering by `target.cardTypes` and `target.classifications` against the attacking card's definition. This ensures triggers like "when a friendly Arasaka unit attacks" only fire for matching units.
- **`discardFromHand` effect**: Creates a `chooseTarget` pending choice (with `payload.type: "discardFromHand"`) when `amount > 1` or hand has more cards than the amount. In the current engine behavior, this means a pending choice is still created when `hand.length === amount` and `amount > 1`; it only auto-resolves when there is no actual selection to make (for example, a single-card discard with exactly one card in hand). Resolve the pending choice with `engine.resolveDiscardFromHand(cards)`. The move lives in `packages/engine/src/moves/resolve-discard-from-hand.ts`.
- **Conditional effects (effect.conditions)**: `executeAbilityEffects` evaluates `effect.conditions` before each effect. If any condition fails, the effect is skipped. For example, `discardFromHand` with a `streetCred` condition only fires when the player's Street Cred meets the threshold.
- **`chooseEffect` modal (choose one / both)**: Effect tag `chooseEffect` with labeled `options[]` (each option may carry `conditions`). Engine filters options by conditions; a single remaining option auto-resolves; otherwise it suspends into a `chooseEffect` pending choice. Resolve with `engine.resolveChooseEffect(optionId)` / move `resolveChooseEffect`. Simulator wiring: adapter action id `resolveChooseEffect` with `optionId` option-selection, `ChoiceModal` dispatches it. Add the tag to `effect-corpus` REQUIRED_FIELDS and recurse into `options[].effects`. Used by Pyramid Song (both only when friendly d4 is a min Gig; otherwise choose one).
- **`not` condition**: `{ condition: "not", of: <condition> }` negates a nested condition. Used to gate Pyramid Song's single-mode options when a friendly min d4 is absent.
- **`payEddies` cost reduction**: `costs: [{ cost: "payEddies", amount: N, reduction: { target, reductionPerCount, min } }]`. Count matching targets (e.g. friendly Gigs with `minValue: 8`), subtract `count * reductionPerCount`, floor at `min` (usually 0). Applied in both ability availability and payment (`activate-ability` + `ability-executor`). Johnny Silverhand uses this.
- **Bound target `classifications` filter**: `target: { selector: "bound", id, classifications: ["Rocker"] }` keeps only bound cards that match. Prefer this over a separate `targetExists` over "any friendly Rocker" when the printed text is "if **it** is a ROCKER". Johnny's optional +2 uses this with `optional: true` on `modifyPower`.
- **`cantReady` rule + `untilSourceNextTurn`**: `grantRule` with `rule: "cantReady"` and `duration: "untilSourceNextTurn"` (expires at start of the **source** controller's next turn). Ready steps (`startTurn` / `readySpentCards` in flow + gain-gig) skip cards whose effective rules include `cantReady`. Pacifica Netrunner: spend + cantReady when Street Cred is even. **Street Cred is the sum of every gig die face value**, not a subset of dice.
- **Optional free `playCard` with decline → hand**: `playCard` with `free: true`, `optional: true`, and `elseEffects` (usually `moveCard` → hand). Pending choice sets `canDecline: true`; resolve play with `resolveCardToPlay({ cardId })` or decline with `{ pass: true }` to run `elseEffects`. Simulator: adapter must expose a `pass` boolean on `resolveCardToPlay` when `canDecline` is true (Judy Álvarez — Nothing to Doubt).
- **Free-play of revealed Gear**: Do not land Gear unattached on the field. When optional free `playCard` targets a Gear without `attachTo`, open a `chooseTarget` attach-host choice (`targetPurpose: "attachHost"`) with `canDecline` + `elseEffects`, or auto-apply `elseEffects` when no legal host exists.
- **Gear `{Defeated}` when host dies**: Host defeat must emit `cardDefeated` for each attached gear **after** detach, with `hostId` set to the defeated host. `buildContextTargets` stores `host` from `event.hostId`; `selector: "host"` falls back to `contextTargets.host` when `attachedToId` is null. Bottom-deck "this Unit" on gear Defeated text targets `host`, not `self`. Free-play "another Unit" from trash should `excludeOf: { selector: "host" }`. Covered by The Relic — Experimental Biochip. Combat path: `defeatHostAndAttachedGear` in `resolve-attack.ts`; effect path: `handleDefeat`.
- **Simulator must ship with new pending-choice moves**: Landing a new pending choice without adapter/`EngineAction`/UI dispatch soft-locks human play. Checklist: types pending choice → move in `MOVE_IDS` → AI resolver → adapter `actionFromChoice` + `cyberpunkSubmissionToPayload` → multi-game `e2e` EngineAction + `interactionDispatch` + `EngineProvider` + ChoiceModal/PromptBanner → adapter tests.

### Static `modifyPower` continuous abilities (kind: `"static"`, no trigger)

These are evaluated dynamically — they are **NOT** stored as `continuousEffects`.

1. Check `packages/engine/src/static-effects/index.ts` for `computeStaticPowerModifier`. If the function or the relevant branch is absent, implement it before writing tests.
2. Check `packages/engine/src/moves/resolve-attack.ts` — it historically had a local `getEffectivePower` copy. If it still does, remove it and import from `static-effects/index.ts` so attack resolution picks up the new modifier.
3. Static abilities do **not** emit events; skip the "Action log" scenario for pure static modifiers.

### Per-target `attacking` condition in static abilities

The generic `evaluateCondition("attacking")` checks `ids[0]` (first resolved card), which is wrong for per-unit buffs like "Your Arasaka units have +1 power when attacking."

In `computeStaticPowerModifier`, special-case `attacking`: check `attack.attackerId === cardId` (the card whose power you're computing) instead of using the generic evaluator.

**Do NOT change `evaluateCondition` itself** — triggered abilities rely on the existing `ids[0]` semantics.

---

## Step 4 — Write the tests

Replace the scaffold body. Structure the file as **one `describe` block per keyword/ability**, with the ability's full rules text as the `describe` label. Inside each block, cover:

| Scenario            | What to assert                                                                                                |
| ------------------- | ------------------------------------------------------------------------------------------------------------- |
| Happy path          | The effect fired, state changed correctly                                                                     |
| Side effects        | Cards spent, counts changed, zones updated                                                                    |
| Negative path       | `expectFailure` with the right `errorCode`                                                                    |
| Action log          | `getLastActionLog()` has the right `messageKey` and `params`; `formatActionLog` produces readable output      |
| Power during attack | For static power modifiers: use `toHaveEffectivePower` to assert effective power when attacking and when idle |

Add at least **8 meaningful tests** beyond the scaffold. Note the baseline test count before starting.

### Fixture rules — by card type

#### Legend

- **Default (triggered / flip abilities)**: `legendArea: [legend]` — card starts face-down; static abilities are **INACTIVE**; enters play via `callLegend`.
- **To test a static ability without calling the legend first**, use:
  ```ts
  legendArea: [{ card: legend, faceDown: false }];
  ```
  Omitting `faceDown: false` silently disables the ability — you will see base power.
- **GO SOLO legends entering ready**: `field: [{ card: legend, spent: false, faceDown: false }]` — no `legendArea` entry needed. The `faceDown: false` is critical: legends default to `faceDown: true` at creation time (based on initial zone), and the fixture only overrides `faceDown` when explicitly set. Without it, triggered abilities on a field legend will be silently inactive because `collectFromAllCards` skips face-down legends.
- Filler legends (auto-filled when `legendArea` < 3) start face-down and cannot silently activate static abilities — no need to exclude them explicitly.
- **`spent: true` is overridden by `skipSetup`** for legend area cards: the fixture engine resets all legend area cards to `spent: false` on setup. To test "legend is already spent" scenarios, use `engine.patchState(draft => { ... draft.G.cardIndex[id].meta.spent = true; })` after creating the fixture.
- **`callLegend` always costs 2 eddies**: add `eddies: 2` (or more) to any fixture that calls a legend.
- **`attackRival` / `attackUnit` now fire `cardAttacks` triggers**: legends and field units with `trigger.trigger === "event" && event.event === "cardAttacks"` will fire when any unit attacks (after the engine fixes in PR feat/implement-river-ward-detective-on-the-hunt).

#### Unit

- **Play from hand** (summoning sickness applies): `hand: [unit], eddies: cost` → call `engine.playCard(unit)`.
- **Pre-placed on field, ready** (no summoning sickness): `field: [{ card: unit, spent: false }]`.
- **Pre-placed on field, spent**: `field: [{ card: unit, spent: true }]`.
- **GO SOLO units**: play via `playCard(unit)`; they enter ready and can attack that turn.

#### Program

- Programs are one-shot. Place in hand, pay cost, play — the effect resolves immediately and the card goes to trash.
- `hand: [program], eddies: cost` → `engine.playCard(program)` → assert state change, then check card is in trash.
- Programs have no power; skip all power/attack assertions.

#### Gear

- Gear must be attached to a valid host. `hand: [gear], eddies: cost` + a target unit on the field → `engine.attachGear(gear, targetUnit)`.
- When the host unit leaves the field, Gear moves to the same zone (assert this).
- Gear with a static power modifier buffs the **host's** effective power; test with `toHaveEffectivePower` on the host.

### Cross-type fixture rules (apply to all)

- A card definition appears in **at most one player's fixture**; the engine deduplicates filler picks, but explicit placements must not overlap.
- `gigArea` entries: `[{ dieType: "d6", faceValue: 3 }]`. **Standard fixer dice are one each:** `d4, d6, d8, d10, d12, d20`. To create a sided-pair (two dice with the same face value), use two **different** die types with the same `faceValue` — e.g. `[{ dieType: "d6", faceValue: 3 }, { dieType: "d8", faceValue: 3 }]`. Using the same `dieType` twice will silently fail because only one die of each type exists in the fixer area.
- **Filler legends are drawn from the full card catalog.** Never assume a specific card is absent from the legend area unless you control all three slots.
- **Eddies do not regenerate between turns.** Set `eddies` high enough for all plays from the start (e.g. `eddies: cost * 4`).
- **`deck: N` fixture draws N cards into the deck list, but `createMatchState` draws 6 cards to the opening hand.** If you use `deck: N` to test a "trash from deck" or "count deck cards" effect, use at least `deck: 20` (or larger) so that 14+ cards remain after the opening-hand draw. Using `deck: 5` or fewer will leave the deck empty and the effect will silently no-op.
- **To put a card in hand for a second turn**, declare two copies at fixture time: `hand: [card, card]`; the second remains after the first is played.
- **`completeTurn()` cannot be called while an attack is in progress.** Resolve the attack first (via `resolveAttack` steps), then call `passPhase()` once (already in attack phase) instead of `completeTurn()` (which calls `passPhase` twice and fails because the second call is the opponent's turn).
- **Attacking a ready rival unit** returns error code `TARGET_READY`, not `DEFENDER_NOT_SPENT`. Use `expect(failure.errorCode).toBe("TARGET_READY")` in negative-path tests.

### TestEngine conventions

| Convention                                | Detail                                                                                                                                                                                                                                                                          |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine.passToAttackPhase()`              | Wraps `passPhase()`; advances from play to attack phase                                                                                                                                                                                                                         |
| `engine.getAttackState()`                 | Safe accessor; **never** read `engine.getState().G.attackState` directly                                                                                                                                                                                                        |
| `engine.getCard(card)`                    | No zone/player args when the card is unique on the board. **If the card catalog includes the same definition for deck filler, always pass zone and player** — e.g. `engine.getCard(card, "field", P1)` — to avoid resolving to a different instance in the deck/hand            |
| `engine.getLastActionLog()`               | **Never** write a local `lastLog` helper (N/A for static-only abilities)                                                                                                                                                                                                        |
| `engine.getGigValue(playerId, dieIndex?)` | Returns `faceValue` of the nth gig die (0-indexed)                                                                                                                                                                                                                              |
| `engine.getHandCount(playerId)`           | Returns number of cards in hand                                                                                                                                                                                                                                                 |
| `{ as: P1 }`                              | Omit — active player defaults to P1; only pass `{ as: P2 }` when acting as P2                                                                                                                                                                                                   |
| Reusable assertions                       | Belong on `CyberpunkTestEngine` as a method, not as a test-local function                                                                                                                                                                                                       |
| `registerMatchers()`                      | Must be called once at the top of any test file that uses `toHaveEffectivePower` or other custom matchers. Import from `"../../testing/index.ts"`                                                                                                                               |
| `toHaveEffectivePower`                    | `expect(engine.getState()).toHaveEffectivePower({ card: instance.instanceId as string, value: n })` — verify power with/without static modifier, before and during attack                                                                                                       |
| `engine.resolveCardToPlay(gear)`          | Resolves a `chooseCardToPlay` pending choice by selecting the given gear card. Required after any ability that uses the `playCard` effect (e.g. River Ward's equip). Pass `{ pass: true }` to decline optional free plays (Judy). Optional `{ attachToId }` for free-play Gear. |
| `engine.resolveChooseEffect(optionId)`    | Resolves a modal `chooseEffect` pending choice (e.g. Pyramid Song). Pass the option `id` from the pending payload.                                                                                                                                                              |
| `engine.activateAbility(card, idx)`       | Activates a spend-activated ability on a card. `idx` is the 0-based ability index in the card's `abilities` array. Pays costs and executes effects.                                                                                                                             |
| `engine.resolveSearchDeck(cards)`         | Resolves a `searchDeck` pending choice. Pass an array of card refs to select (or `[]` to pick nothing). Selected cards go to hand; rest are bottom-decked.                                                                                                                      |
| `engine.resolveDiscardFromHand(cards)`    | Resolves a `discardFromHand` pending choice. Pass an array of card refs to discard from hand to trash. The number of cards must match the required discard amount.                                                                                                              |

For static power modifiers, add a test proving idle units on the same field are **NOT** buffed (only the qualifying unit benefits).

**When asserting "no effects" on a unit**, filter by `origin: "imperative"` or specific `kind`/`rule` values. Units on the field carry static `cantAttack` (summoning sickness) active effects with `origin: "static"` — a raw `activeEffects.some(e => e.targetCardId === id)` check will always be true and the negative assertion will fail.

---

## Step 5 — Run and iterate

```sh
source ~/.zshrc && vp test packages/engine --run
```

Fix failures. Do not move on until **all tests pass**. Confirm the new test count exceeds the pre-implementation baseline by at least 8.

---

## Step 6 — Retrospective (self-update this skill)

Answer each question below. For any answer that reveals a new pattern, edge case, or constraint, **edit this SKILL.md file directly** to incorporate it. That is what creates the virtuous loop — each card either confirms existing patterns (prompt stays tight) or reveals a new constraint (prompt absorbs it so the next card starts with that knowledge already baked in).

Questions to answer:

1. Was any engine operation missing? → document the pattern for detecting this earlier (add to Step 3)
2. Did any fixture constraint cause a failing test that was surprising? → add a note to the matching card-type fixture section in Step 4
3. Was a new `TestEngine` helper needed? → add it to the conventions table
4. Did any rules question arise that the skill didn't answer? → note it so the `cyberpunk-tcg-rules` skill can be updated
5. Were any `ActionLogMessageKey` entries missing? → note the pattern for adding them
6. Was there a per-target condition (`attacking`, `playedThisTurn`, etc.) that needed special handling in `computeStaticPowerModifier` rather than the generic `evaluateCondition`? → document the pattern
7. Did a new card type reveal fixture patterns not yet covered in Step 4? → add a new card-type section

**After editing, commit the updated SKILL.md** with message: `docs(skills): update implement-card playbook after {Card Display Name}`.

---

## Step 7 — Make a PR

- **Branch**: `feat/implement-{CARD_FILE}`
- **Commit message**: `feat(engine): implement {Card Display Name}`
- **PR description** must include:
  - Card type and which abilities are covered
  - Which engine operations were added or reused
