# Star Wars Unlimited Testing

Start with focused engine validation in `packages/engine`.

The card corpus is declarative: `packages/cards/src/cards` owns printed
metadata and typed ability/effect definitions, while `packages/engine/src`
interprets those definitions through commands, target resolution, and effect
execution. Behavior tests should exercise the runtime through real commands
and pending choices, with catalog integrity tests covering static card shape.

Recommended layers:

- Engine Only: targeted tests under `packages/engine/src` for card behavior,
  legality, costs, targeting, combat, and prompt resolution.
- JSDOM: add simulator adapter fixtures after a Star Wars Unlimited simulator
  surface exists.
- Playwright: add user-visible route coverage after the game is mounted in the
  shared simulator or a game-specific app.

## Exercise a new card

Use `SwuTestEngine.fromFixture` and a definition from `getCardBySetCode`.
Make the leader, base and resources match the intended aspect penalty.
Use `fixtureCard` for two copies, including copies from different sets.
Drive actions with `playerOne` and `playerTwo`. Check the actual choice owner
and try an illegal answer. Compare `getProjectedState` for each player. Save
the state during a choice and use `SwuTestEngine.fromState` on its JSON
round trip to check replay. Use `combatDamageTo` for a defeated defender.

| Case | Example under `packages/engine/src/cards` |
| --- | --- |
| Opening, mulligan, ready step | `opening-rules.test.ts` |
| Alternative costs, aspects and payments | `play-cost.test.ts` |
| Hidden resources, independent Smuggle costs | `smuggle.test.ts` |
| Attacks that pause for abilities | `attack-choices.test.ts` |
| Leader faces and controller restrictions | `special-faces.test.ts` |

The [monthly import procedure](tools/import-card-data/README.md) explains
how to compare snapshots. Record rules assumptions with the tests. In
particular, review the opening-hand interaction for IC27 006 and the
discard play cost for IC27 147 if new card rulings appear.
