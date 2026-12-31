# Riftbound end-game summary

## Existing patterns

| Game            | Owning surface                  | Useful pattern                                                                                                                                                     |
| --------------- | ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Cyberpunk       | `EndGameModal/EndGameModal.tsx` | Shared `PostGameModal`, participant identities, series metadata, replay actions, separate server confirmation for progression. Analytics come from stored records. |
| Alpha Clash     | `AlphaClashPostGameSummary.tsx` | Compact shared dialog, final public state, final-motion gate, inspect board and reopen. Neutral hot-seat result copy.                                              |
| Flesh and Blood | `FabPostGameSummary.tsx`        | Separate game and match scopes; overview, turn, hand, and card analytics. Values distinguish recorded and illustrative sources.                                    |

## Riftbound data selection

Use the existing compact shared modal and Mantine controls. Show player names,
public Legend artwork, final points, target score, turn, and public hand/deck/discard
counts. Show unknown points as an em dash. Do not expose private card identities.
Use neutral winner copy for spectators and shared-seat practice, and team outcomes
for four-player manual practice.

A completed game does not prove a completed match. Local best-of-three practice
supplies its series result and next preparation action. Manual hosted games use
server completion and score events. Automated hosted competition games display
confirmation status; only an effective, validated official series receipt supplies
a match outcome. Quarantined and superseded receipts do not establish that outcome.

Keep final board inspection and reopening available. Wait for the automated
practice presentation gate before opening. Manual hosted progression exposes a
Next game action, so a next-game notification does not discard the summary.
Replay access remains in manual hosted play; bot diagnostic exports remain in the
practice menu. Play again opens practice configuration.

Do not invent duration, rating changes, point-source breakdowns, battlefield
control history, combat totals, or per-card performance from the final board.
Those need recorded history or an analytics contract. No engine rules or shared
protocol changes are required by this UI.

## Local validation

- Focused summary tests: outcomes, private-card boundaries, presentation readiness,
  dismissal/reopening, match versus game outcome, unknown scores, and team victory.
- Manual hosted page tests: persisted results, next-game announcement, confirmed
  match score, and existing recovery behavior.
- Automated hosted page tests: accepted official result and quarantine fallback,
  plus existing transport and receipt checks.
- Browser fixture: `/riftbound/simulator/tests/manual-actions?case=post-game`.
  Synthetic results support inspect, reopen, next-game, and play-again controls.
- Inspect desktop and mobile layouts. These fixtures and mocked transport tests do
  not prove a hosted match, persisted replay access, or competition progression.

Validation in this checkout: 35 tests passed across the three focused files.
The in-app browser verified the fixture at 1280×720 and 390×844, plus a real local
bot-practice concession and Play again opening configuration. The Riftbound type
check remains blocked by concurrent board-correction work: `manualCorrection`
is not accepted by the current engine Action type in `automated-session.ts` and
`AutomatedPractice.page.tsx`. These unrelated edits were preserved.
