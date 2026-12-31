# Riftbound assisted tabletop

Human matches use the existing tabletop reducer and server adapter. Helpers
prepare explicit table changes; they do not call the automated rules engine.
The automated bot viewer uses a separate session and runtime. See
[bot mode](riftbound-bot-mode.md) for its current scope. Human-versus-bot is available at
`/riftbound/simulator/practice?mode=bot`; it has one fixed human seat and one
bot seat. See [human-versus-bot](riftbound-human-bot-mode.md).

## Player control

Open **Gameplay helpers** in the match panel. Select the changes, select
**Review changes**, then **Apply confirmed changes**. **Edit** returns to the
inputs. **Dismiss** discards the proposal. None of these preparation steps
changes the table.

| Helper   | Confirmed changes                                                                             | Still controlled by players                                                        |
| -------- | --------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| Mulligan | Replace up to two own hand cards; draw first, then recycle the selected cards in random order | Whether a mulligan is appropriate; special card effects                            |
| Tokens   | Add the chosen type, quantity, destination, readiness, Might and markers                      | Whether the effect applies; targets and other effects; removal of Temporary tokens |
| Damage   | Set agreed total damage on selected own face-up board cards                                   | Damage assignment, destruction, control, points and victory                        |
| Turn     | Review start/continue; edit draw, channel, ready-board, resource-pool and marker steps        | Beginning effects, exceptions and scoring                                          |
| Payment  | Review and edit the rune sources before paying                                                | The intended cost and whether the play is permitted                                |

The existing showdown/focus and declared-chain controls remain manual. A
chain item records player intent; resolving it does not execute card text.
Players record damage on their own cards after agreeing on the result.
Direct board actions remain available for exceptions and corrections.

Token reminders currently cover Faithful Manufactor, Forge Future and
Sprite Mother. Moving one of these from hand/champion/chain onto the board
opens an editable proposal. It does not create a token. Loading a table,
changing seats and rewinding do not produce reminders. Other cards use the
same token form opened by the player. These three hints are a bounded first
set, not automatic support for every token-producing card.

Mulligan ordering follows Core Rules 117 and 417 in the
[October 9, 2026 Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf).
An insufficient deck produces an error for manual resolution; the helper
does not infer replacement or loss effects.

## Runtime and transport

- Manual snapshots use `runtimeProfile: "manual-tabletop"`. The manual
  parser rejects automated profiles. The shared board may display an
  `automated-practice` projection, but manual mutations reject nonmanual profiles.
- Each proposal captures its seat, revision and history branch. If the table
  changes, the player must review a new proposal. The server applies the
  batch atomically and rejects stale or duplicate acceptance.
- The server randomizes mulligan recycling. Local practice does the same.
  Public activity logs record the count, not selected private card names.
- Player projections retain generic token definitions so the same helper
  works with hidden-information views and optimistic updates.
- Existing snapshots, action receipts and history support restoration and
  corrections. Helpers use these contracts rather than a second game state.
- `vite.riftbound-fixtures.config.ts` rejects automated engine or gameplay
  imports in the human fixture build and writes a dependency report.

Prepared payments are discarded when tools close, seats change, or the
table revision/history branch changes. Turn proposals are discarded on a
seat change, recovery branch or interaction lock. Board hotkeys do not run
inside helper dialogs.

## Validation

Run from the indicated owning package:

```sh
# packages/riftbound/riftbound-tabletop
vp test run --configLoader runner
vp exec tsc --noEmit

# packages/riftbound/riftbound-server-adapter
vp test run --configLoader runner

# apps/multi-game-simulator
vp test run --configLoader runner src/games/riftbound/AssistedHelpers.test.tsx src/games/riftbound/ManualTabletopTools.test.tsx src/games/riftbound/manual-interactions.test.tsx src/games/riftbound/RiftboundTabletop.test.tsx src/games/riftbound/manual-ui-adapter.test.ts src/games/riftbound/LiveMatch.page.test.tsx
vp exec tsc --noEmit -p tsconfig.riftbound.json
vp run build:riftbound-fixtures
```

The implementation check passed 57 tabletop tests, 17 adapter tests and 46
focused UI tests. Type checks passed. The human fixture build passed its
engine-import guard. Browser checks covered desktop and 390px mobile
layouts, mulligan review/edit/apply, dismissed token proposals, confirmed
tokens, turn cancellation, and 99 damage remaining on the board without
automatic destruction or scoring.

Local review evidence is under `.cache/riftbound-assisted-evidence/` at the
repository root: `mulligan-helper.mp4`, `token-helper.mp4`,
`mulligan-review-final.png`, and mobile damage screenshots. Videos contain
local fixtures and pauses between actions. They have not been sent to Riot.
Final Riot review remains required under the supplied approval terms.

This scope verifies local UI and adapter snapshot restoration. It does not
prove hosted authentication, two-browser networking, production deployment,
all card hints, or final approval of the automation level.
