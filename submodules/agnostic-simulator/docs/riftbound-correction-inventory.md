# Riftbound board correction inventory

Scope: repair an existing automated match after participant approval. These are
judge edits, not normal plays: no cost payment, triggers, scoring awards, or
hidden-information grants occur as side effects. Every accepted edit is an
atomic, versioned replay action. Normal actions and bots pause until exit.

The baseline was compared with Alpha Clash's judge commands, Cyberpunk's board
correction commands, and Riftbound's native state and manual tabletop tools.

| Correction          | Required behavior                                                                                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Score               | Set either player's points. Do not declare a winner.                                                                                                                 |
| XP                  | Set either player's legend XP.                                                                                                                                       |
| Energy              | Set unrestricted, spell-only, showdown-only, or unit-only Energy.                                                                                                    |
| Power               | Set each domain or Universal Power, including restricted pools.                                                                                                      |
| Clear resources     | Empty all floating resource pools for a player.                                                                                                                      |
| Card status         | Set damage, buffs, readiness, stun status, and empowerments.                                                                                                         |
| Might adjustment    | Set an explicit temporary might adjustment.                                                                                                                          |
| Ready all           | Ready a player's public board cards.                                                                                                                                 |
| Ability use         | Reset a card's used activated abilities.                                                                                                                             |
| Player usage        | Reset recorded per-turn player/field ability usage.                                                                                                                  |
| Zone movement       | Move a known card between hand, board, trash, banishment, main deck, rune deck, and champion zone; retain ordered piles and valid incarnations.                      |
| Board position      | Reposition a unit/gear and its attachments.                                                                                                                          |
| Draw                | Draw from the main deck without triggering abilities.                                                                                                                |
| Channel             | Move runes from the rune deck to the board.                                                                                                                          |
| Shuffle             | Shuffle either deck with recorded deterministic RNG.                                                                                                                 |
| Control             | Change a public board card's controller and move attached gear consistently.                                                                                         |
| Attach              | Attach public gear to a public friendly unit without firing abilities.                                                                                               |
| Detach              | Detach gear without changing its location.                                                                                                                           |
| Hidden face         | Hide/reveal an authorized unit at an existing battlefield. Never expose an opponent's hidden card to the correction form.                                            |
| Battlefield control | Set or clear the controller of an existing battlefield.                                                                                                              |
| Tokens              | Create an implemented unit/gear token at a valid location; remove a token safely.                                                                                    |
| Card effects        | Clear temporary modifiers, granted keywords/abilities, and temporary prevention/replacement state on a selected card.                                                |
| Player effects      | Clear temporary play permissions, discounts, restrictions, and resource restrictions.                                                                                |
| Pending resolution  | Explicitly clear a stuck chain, choice, suspended execution, queued effects, and showdown; dispose of chain cards consistently. Other edits require a settled board. |
| Turn/priority       | Set the current player, turn number, and priority at a settled main phase without running start/end effects.                                                         |

## Required guards and validation

- Preserve immutable printed identity, registered decks, actor seats, and history.
- Do not provide raw JSON state import, arbitrary winner edits, or opponent deck/hand browsing.
- Only known public cards or the acting player's own private cards are selectable.
- Removing a board incarnation clears its attachments and transient state safely.
- Reject stale versions, invalid IDs/ranges, unsupported token definitions,
  impossible attachment/zone combinations, and commands without server approval.
- Official competition changes retain the existing competition-command restrictions.
- Verify every row through native correction actions and adapter decoding, then
  through the correction UI. Verify approval, decline, stale commands, exit,
  persistence/replay, private views, and resumed normal play in a hosted game.

## Implementation and validation

All 25 groups above are implemented as 26 typed command kinds. Token creation
and removal are separate kinds. The native reducer validates and applies each
command atomically. The adapter strictly decodes each command and requires
server correction permission. The form limits card choices to known cards and
valid gear/host choices, shows current resource/XP values, and blocks a repeat
edit until the server acknowledges the first edit.

Focused checks:

- Native engine: 32 tests, including all command kinds, private-card rejection,
  attachment departure, restricted resources, and clearing a real native chain.
- Adapter: 16 tests, including every tool, all resource pool types, replay
  restoration, hidden-card views, and permission checks.
- Correction UI and hosted page: 21 tests, including approval controls, pending
  edits, private choices, and attachment/destination filtering.
- Real Redis integration: approval, decline, self/stranger rejection, paused
  normal actions, stale writes, cold restore, exit, and resumed native play.

## Local hosted acceptance, 2026-11-02

[Retained hosted test match](http://localhost:8080/riftbound/simulator/matches/rb-correction-match-e23fc4a8/games/rb-correction-browser-e23fc4a8)

The match used native tournament decks and legal opening decisions. One seat
used the in-app browser; the opponent used a separate authenticated Socket.IO
client with the real gateway's MessagePack parser. No approval or pending
choice was seeded.

- The browser requested correction mode. The opponent received and accepted it.
- All 26 tool kinds were executed through the browser form. The journal retains
  29 correction actions, including a score correction from the opponent seat.
- Both hands remained private to their owners.
- Normal actions were rejected while correction was enabled.
- A browser reload restored the enabled mode and both players' corrected scores.
- Exit restored normal controls. A later correction was rejected.
- The browser ended its turn. The opponent exhausted two runes and played
  Discipline targeting Akali. Both players passed priority; the spell resolved,
  drew a card, and entered Trash.
- A fresh runtime cache restored the saved native state at version 37. It had
  scores 3–2, turn 4, an empty chain, and correction mode disabled.

Local artifacts: `/tmp/riftbound-correction-hosted-audit.json`,
`/tmp/riftbound-hosted-correction-reloaded.png`, and
`/tmp/riftbound-hosted-correction-resumed.png`.

This proves local hosted runtime, gateway, approval, UI, and replay restoration.
It does not certify production deployment, official competition edits, or
completed-match database/replay export persistence. The live chain cleanup case
was verified in the native test; the hosted form exercised that tool on a
settled board.

## Token shortcuts

During approved correction mode, a small `+` opens a token picker on the acting
player's base and battlefields that player controls. Neutral and opponent
locations have no shortcut. The picker fixes the destination and controller to
the clicked area and submits the existing recorded `token` correction command.
The full correction form is available under **Other corrections**.

The picker closes after creation, on Escape, when control is lost, or when
correction mode ends. Pending/disconnected sessions disable creation. Desktop
practice checks created a Mech in the base and a Sand Soldier on a controlled
battlefield, confirmed that other locations had no button, and confirmed that
exit removes all shortcuts. Keyboard opening, Escape, and focus return were
exercised in the in-app browser. Eight focused token/form tests and the owning
Riftbound type check passed. The initial shortcut check used local practice.

### Hosted token acceptance, 2026-11-02

[Retained token match](http://localhost:8080/riftbound/simulator/matches/rb-token-match-77ce011c/games/rb-token-browser-77ce011c)
uses the real local API, gateway, game server, and Redis. Player one used the
in-app browser. Player two used a separate authenticated Socket.IO client with
the gateway's MessagePack parser. This is not two-browser visual coverage.

- Both players completed the native opening. Before approval, no token shortcuts
  appeared. The browser requested correction mode; the opponent received and
  accepted the proposal through the gateway. Normal controls then disabled.
- Player one created a Mech through the base + picker. Player two created a Sand
  Soldier in its base through the native correction command. After an agreed
  battlefield control correction, player one used the field + picker to create
  another Sand Soldier. The opponent received every update. Both seat projections
  contained the same three tokens, owners, controllers, and locations. Private
  hands remained private. Four corrections were recorded from two actors.
- Exiting correction removed the shortcuts and restored normal controls. Through
  the browser's native move prompt, the Mech moved to Emperor's Dais. Both players
  passed focus; it conquered and scored. The optional battlefield effect was
  declined explicitly. Both players ended a turn. At turn three, the Mech was
  ready, all tokens remained, and player one had two points (conquer plus hold).
- Browser reload and cold server restoration both recovered version 12, with
  manual mode off and no pending prompt, chain, or showdown. The live opponent
  token view matched both cold-restored seat projections.
- A rejected optional-effect preview exposed a recovery gap: only retry was
  available. Hosted controls now offer Cancel choice and clear the failed preview
  attempt, so the player can restart the declaration without reloading. The real
  hosted case was cancelled, restarted, and completed with a legal choice.

Validation: 27 focused token, correction, and hosted-page tests; owning Riftbound
UI type check; focused lint/type checks. Evidence:
`/tmp/riftbound-token-hosted-audit.json`,
`/tmp/riftbound-token-hosted-approved.png`, and
`/tmp/riftbound-token-hosted-resumed.png`. This proves the local Docker hosted
flow, not production deployment.

## Docker preview recovery

The primary preview had a missing API dependency, a missing existing migration
function, and simulator OOM kills. The dependency was installed in the primary
Docker volume. The missing function was restored from migration 0114, allowing
normal migrations to complete without resetting data. The separate
`tcg-riftao-qa` services and volumes were left running.

The simulator now has configurable heap/container limits and bounded restart
recovery. This primary preview was run with a 2560 MB Node heap and 4 GB
container limit to fit alongside the separate QA stack:

```sh
MULTI_GAME_SIM_NODE_HEAP_MB=2560 MULTI_GAME_SIM_MEMORY_LIMIT=4g \
  node scripts/docker-dev.mjs up -d --no-deps multi-game-sim
```

The platform web dev server started for the sign-in check was stopped after the
check. The simulator, API, gateway, game server, Redis, and PostgreSQL remain the
required hosted test scope. The practice preview is at
[localhost:8080](http://localhost:8080/riftbound/simulator/practice?mode=bot).
