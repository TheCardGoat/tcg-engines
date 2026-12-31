# Target selection in Lorcana fixtures

Use this guide to trace a choice from the engine to an interactive fixture
or the automation planner, then back to the engine. The fixture package
can load the engine and real cards together. Keep legality in the engine
so both consumers receive the same restrictions.

## Start with the engine

| Question | Owner |
| --- | --- |
| Which cards and players can this effect target? | [`analyzeEffectTargets`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/targeting/runtime/target-analysis.ts) |
| What does the chooser receive? | [`TargetResolutionSelectionContext`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/types/resolution-selection.ts) |
| How are distinct roles represented? | [`SlottedTargetInput`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/targeting/slotted-targets.ts) |
| How are the submitted choices checked and resolved? | [`resolveEffect`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/runtime-moves/resolution/resolve-effect.ts) |
| When does a new triggered ability inherit a previous target? | [`resolveCreateTriggeredAbilityEffect`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/runtime-moves/resolution/action-effects/create-triggered-ability-effect.ts) and [`registerAbility`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/triggered-abilities/index.ts) |

For a `target-selection` or `discard-choice`, check the chooser, request,
candidate IDs, zones, filters and selection limits. Use `maxSelections`
to constrain selection. The engine can reduce this value when the
candidate pool is small. Use `declaredMaxSelections`, when present, for
the printed allowance. Respect `ordered`, `canDeclineSelection` and
`originatesFromOptional`. Test acceptance and refusal separately.

For a trigger that needs `previous-target`, inspect the result of the
preceding effect. If that effect supplied no target, the creation step can
skip registration. Check registration before debugging the prompt.

## Trace the interactive choice

1. Start in [the game context](../src/lib/features/simulator/context/game-context.svelte.ts).
   Identify the pending request for the active seat. Compare the projected
   `pendingChoice.requestID` with the selection context's `requestId`.
2. Inspect [the pending effect](../src/lib/features/simulator/model/pending-effect-payload.ts)
   and the [target prompt helpers](../src/lib/features/simulator/model/resolution-target-prompt.ts).
   `isSupportedResolutionTargetEffectType` recognizes effect families.
   `getResolutionTargetPromptMessage` provides the text for a slot when
   dedicated text is available. The [prompt snapshot helper](../src/testing/ui-state/prompt-snapshot.ts)
   exposes the selection for fixture assertions.
3. Check how the context constructs `targets`. A choice of several cards
   with the same filter can use a flat array. When the context supplies
   `expectedSlottedKind`, inspect the named roles and their order in
   [the slot registry](../../../../../lorcana/packages/lorcana/lorcana-engine/src/targeting/slotted-targets.ts).
4. Follow [`dispatchSimulatorMove`](../src/lib/features/simulator/model/move-dispatch.ts)
   to `engine.dispatch`. Verify the accepted command and resulting engine
   state. A local highlight alone cannot confirm the move.

### Distinct target roles

The fixture helper `buildSlottedTargetsFromSelection` handles two shapes.

| Kind | How the fixture builds the payload |
| --- | --- |
| `move-damage` | Put the first selection in `from` and the second in `to`. Check the owner restriction on each slot. |
| `move-to-location` | Use the last slot for `location`. Keep the selected characters from the earlier slots in `subject`. Omit unfilled character slots. |

The engine also defines `shift-and-choose` and `banish-and-play`. The
fixture helper throws for these two kinds. Add the prompt and payload
handling before using either in an interactive flow. When adding a kind,
update `SLOTTED_TARGET_KINDS`, `SLOTTED_TARGET_SLOT_KEYS`, the type guards
and the exhaustive switches. Check `resolveSlottedTargetInputWith` for
test inputs that still need to resolve card IDs. Check
`flattenSlottedTargets` for consumers that use positional IDs.

## Trace the automated choice

Start in [the planner](../../../../../lorcana/packages/lorcana/lorcana-engine/src/automation/planner.ts).
`buildTargetVariants` constructs candidate combinations.
`prioritizeTargetIds` and `prioritizeTargetVariants` order the candidates.
The [search limits](../../../../../lorcana/packages/lorcana/lorcana-engine/src/automation/types.ts) bound the candidate pool
and combinations per family. An absent candidate can indicate a search
limit. Check engine legality before changing the search.

For a legal but unexpected choice, inspect
[`scoreAutomatedActionTargets`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/automation/target-priority.ts)
and [`classifyTargetedStepPolarity`](../../../../../lorcana/packages/lorcana/lorcana-engine/src/automation/effect-polarity.ts).
Compare the actor, the recipient, the effect and the board state. For a
change to a slot, test a combination with different candidate pools for
the source and destination. See [the automation guide](../../../../../lorcana/packages/lorcana/lorcana-engine/src/automation/README.md).

## Focused examples

- [Cheshire Cat](../src/testing/ui-state/prompt-snapshot.test.ts) tests
  two slots. After choosing a damaged source, verify that the destination
  list excludes friendly characters.
- [Basil](../src/testing/ui-state/basil-disguised-detective.test.ts) checks
  the seat that makes the discard choice and the result of declining the
  preceding optional effect.
- [Multi-target effects](../src/testing/targeting/multi-target-effects.test.ts)
  and [the targeting tests](../src/testing/targeting/) exercise engine
  resolution. [Browser cases](../e2e/targetting/) use the [Playwright setup](../e2e/README.md).

Run the two prompt tests from [the fixture package](../) without a server.

```sh
bun test src/testing/ui-state/prompt-snapshot.test.ts src/testing/ui-state/basil-disguised-detective.test.ts
```
