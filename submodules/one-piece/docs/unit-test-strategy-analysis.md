# One Piece Unit & Card Behavior Test Strategy

## Goals

1. Every printed ability has at least one **command-driven** behavior test.
2. Tests read like a short play sequence a non-engineer can follow.
3. Tests drive the engine the way a player does: play cards, pay costs, choose
   targets, accept/decline options, attack — never private `MatchState` edits
   for ordinary proofs.

## Target standard (hard requirements)

### 1. Coverage

- Every **non-vanilla** canonical Character, Event, Leader, and Stage has at
  least one file under `packages/engine/tests/cards/**` that drives
  `OnePieceTestEngine` with real player commands.
- Vanillas are covered by one parameterized **play-through** suite (play from
  hand with enough DON!!, no effect prompts) plus the catalog "no ability"
  invariant in the default suite.
- Reprints / alternate arts share the canonical test (no per-printing copy).

### 2. Ergonomic readability (not Cucumber)

Prefer ordinary TypeScript that still reads top-to-bottom like a match:

```ts
test("player activates Sanji, pays top Life, and takes two rested DON!!", () => {
  const engine = OnePieceTestEngine.create({
    character: [op01Sanji013],
    life: [eb01Doma005, eb01Fourtricks025, eb01MountainGod018],
    restedDon: 2,
  });

  engine.activateMain(op01Sanji013);
  engine.accept(); // you may pay Life
  engine.chooseAmount(2); // give up to 2 rested DON!!

  const view = engine.getView("south").players.south;
  expect(view.characters[0]).toMatchObject({ attachedDon: 2, power: 7000 });
});
```

Rules of thumb for non-technical review:

- **One sentence** test name stating what the player does and what happens.
- **Arrange → Act → Assert** with blank lines between phases.
- Prefer helpers: `play`, `activateMain`, `choose`, `accept`, `decline`,
  `attack`, `passTurn` over raw command objects.
- Assert **what a player sees** (field, power, hand, DON!!, no leftover prompt).
- Avoid `getState().players` / internal zones unless testing projection itself.

### 3. User-like interaction

| Player does | Test calls |
| --- | --- |
| Play card from hand | `engine.play(card)` |
| Activate Main ability | `engine.activateMain(card)` |
| Pick targets on the board | `engine.choose("effectTargetSelection", [card])` |
| Accept optional text | `engine.accept()` |
| Decline optional text | `engine.decline()` |
| Attack | `engine.attack(attacker, defender)` |
| End turn | `engine.passTurn()` |

Do not enqueue effect blocks, mutate Life totals, or skip the prompt the UI
would show.

## Ongoing practice

- New cards: write the behavior test **before** or with the definition; use the
  helpers so reviews stay readable.
- Do not add new `validateCardAbility` placeholders under `src/cards/**`.
- Prefer extending shared helpers over copying fixture boilerplate.
- Keep parser unit tests in `op-card-parser`; keep engine play in
  `tests/cards`.

## Success metrics

| Metric | Target |
| --- | --- |
| Ability cards with `tests/cards` command-driven test | 100% of non-vanilla canonicals |
| Vanilla play-through in default suite | 100% of inventory vanillas |
| Placeholder-only generated tests | Not counted; not required in CI include |
| Test readability | Name + helpers allow a non-engineer to narrate the play |
