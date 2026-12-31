# Riftbound human-versus-bot

Open `/riftbound/simulator/practice?mode=bot` in the simulator. The practice
selector and testing hub link to this mode. For isolated development, use
`vp run dev:riftbound-bots` from `apps/multi-game-simulator` and open
`http://127.0.0.1:5195/?mode=bot`.

The existing engine owns all rule resolution. Player one is the human;
player two is a worker-backed bot. There is no seat switch, second human
seat, invite or hosted automated match. The board uses the existing
Riftbound renderer with manual mutations disabled. It shows only the human
player's private cards.

## Decisions

- Select an action, review its choices, then select **Confirm action**.
  **Cancel** returns without submitting. The engine validates the final
  action before it can be confirmed.
- **More actions** reveals further legal suggestions. Each suggestion can
  include a different target, cost, mode, destination or optional payment;
  the review shows those details.
- **Move a group** selects a subset of ready units and its destination.
  The engine checks movement restrictions.
- Ordered decisions have up/down controls for play order, recycled runes,
  inspected remainder, trigger order and combat damage order.
- **Resource payment** can override the engine's default allocation of
  Power and restricted Energy. Invalid allocations cannot be confirmed.
- **Pause bot**, **Resume bot** and **Next bot action** control the opponent.
  Reset, pause and a changed game position discard pending worker answers.
  The human can concede while either player has the decision.
- The status explains pending decisions, priority, showdown and chain state.
  Numbered battlefields distinguish destinations with identical card names.
- **Decks and new game** starts a fresh seeded session and clears open choices,
  including when the shuffle seed stays the same. Invalid seeds block reset. Changing mode starts
  a separate runtime; it does not convert an existing table.

Each seat can use Garen starter mechanics, Akali (Gorica), or Master Yi
(Ekpilot). Open **Decks and new game**, choose both decks, and select
**Start new game**. The list preview shows the champion, main deck, runes,
and battlefields. Selections do not alter the current game. The opponent uses
the existing Expert bot, which has full information about both hands, decks,
and hidden cards; the UI states this. Each seat also supports
[custom text and JSON imports](riftbound-bot-mode.md#custom-imports-both-bot-modes)
through **Decks and new game**. This is a local practice mode; it does not claim hosted play or coverage of every card interaction.

## Validation

From `apps/multi-game-simulator`:

```sh
vp test run --configLoader runner src/games/riftbound/AutomatedPractice.page.test.tsx src/games/riftbound/HumanActionControls.test.tsx src/games/riftbound/PracticeMode.page.test.tsx src/games/riftbound/automated-session.test.ts src/games/riftbound/practice.test.ts
vp exec tsc --noEmit -p tsconfig.riftbound.json
vp run build:riftbound-bots
```

Tests exercise a complete game through human confirmations and bot
decisions, a fixed human seat, hidden opposing cards, cancellation, pause,
reset, concession during a bot turn, explicit payment validation, arbitrary
movement groups and ordered choices. The automated projection cannot be
restored as a human table or accept manual commands.

Browser checks exercise the real worker, opening choice, rune use and card
play, including a 390px mobile confirmation. Local screenshots and the two
assisted-mode review videos are in `.cache/riftbound-assisted-evidence/` at
the repository root. Nothing has been deployed or sent for external review.


Additional bot-mode validation completed in this chat:

- 17 focused tests passed, plus the Riftbound TypeScript check and isolated build.
- The built browser bundle completed seed 17 in 72 actions, on turn 11,
  through human confirmations and the real worker, with an 8-point human win.
- Browser checks included triggered targets, combat damage order and mobile
  confirmation at 390 × 844. Evidence is at the repository root in
  `.cache/riftbound-human-bot-validation/`.
- A fixed preview on port 5196 avoids development reloads from concurrent edits.
  Run `vp preview --config vite.riftbound-bots.config.ts --port 5196` after building.
