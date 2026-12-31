# Riftbound server adapters

`createRiftboundGameAdapter(catalog)` remains the native manual tabletop adapter.
`createRiftboundAutomatedGameAdapter(catalog)` selects the explicit
`riftbound-automated`, version 1, `rules-engine` execution profile. Do not route a
stored automated game to the manual adapter when its profile is unavailable.

The automated adapter uses `@tcg/riftbound-engine` for all actions and terminal
results. It has no manual counter, zone-edit, arbitrary-winner, client-snapshot,
undo or clock capability. The trusted forfeit hook accepts explicit concession
reasons only. Disconnect and timeout decisions belong to competition policy.

## Preparation and commands

Supply section-aware cardsMaps with `legend`, `main`, `rune`, `battlefield` and
optional `side` entries. Main includes the chosen champion. Each seated owner's
declarations must contain `chosenChampionId`; optional `additionalLegendIds`
carry supported extra-legend choices. Catalog identities resolve to executable
canonical cards. Both registration legality and engine support are checked.
Incomplete library drafts must not be admitted.

Before engine creation, collect each player's battlefield choice and pass:

```ts
seriesContext: {
  version: 1,
  battlefieldsByOwnerId: {
    [player1Id]: firstSelectedBattlefieldId,
    [player2Id]: secondSelectedBattlefieldId,
  },
}
```

Choices must belong to the corresponding registered deck. If a previous-game
loser has first-player choice, resolve that choice before creation and supply
`firstTurnPlayerId`. The adapter does not silently choose for that player.
Standard preparation owns legal choices across games, readiness and advancement.
It is shared by normal manual and automated games. The removed Riftão league
preparation and launch interfaces are not part of this adapter.

Dispatch the native action type as `moveType`, with its other fields as payload.
The exhaustive action codec validates the wire shape. The native engine validates
timing, ownership, costs and targets. Authenticated platform actors map to native
`p1`/`p2` seats. Accepted commands are actor-private because choices can contain
hidden card references.

Viewer output is `{ executionProfile, stateVersion, actorIdsByPlayer, game }`.
`game` is the engine's allowlisted `projectGame` output. Native identifiers stay
inside the game contract; the explicit actor map connects them to platform seats.
Spectator and ordinary replay viewers receive public projections, never the full
deck map, RNG, private hand, action journal or interrupted-action checkpoint.
The automated hosted UI must consume this contract; the manual tabletop UI is a
different contract.

The persisted runtime card map uses native `card:N` and battlefield IDs. It also
retains unselected registered battlefields and sideboard cards under private
inventory IDs. The serializer produces this normalized map, rather than reusing
the registration instance IDs. Hosts must cache the serialized map so warm and
cold runtimes resolve the same IDs. Viewer resources contain only the IDs visible
in that viewer's projection, including visible generated cards; they never expose
the full registered pool. Cosmetic printing bindings follow the mapped copies.

## Persistence and recovery

Snapshot codec 1 retains the validated setup and every accepted native action,
with rules/profile version, state counter and SHA-256 digest of the resulting
state. Restore validates profile, seats, seed, decks, sequence and action shapes,
replays all actions through the engine, and verifies the digest. It never adopts
an unchecked raw GameState. A changed rules implementation that changes the
replay result fails closed and needs an explicit compatible restore version.

The journal is capped at 20,000 actions and 4 MiB of snapshot state. A command
that would exceed either cap is rejected before it changes the engine. The host
must surface the resulting recovery-review error; it must not drop history or
resume a stale snapshot. Restore cost grows with accepted actions. Measure that
cost and implement a verified checkpoint codec if required before admitting a
production capacity target. These limits and focused tests are not evidence of
500 simultaneous hosted matches.

`@tcg/riftbound-server-adapter/testing` provides real-catalog legal deck fixtures
for host conformance tests. The adapter tests cover native action legality,
rules-derived victory, explicit concession, privacy, corrupt recovery and
preservation of the manual factory. Hosted transport, competitive readiness,
result settlement and the automated browser surface require integration tests.
Focused adapter tests resolve engine source through Vite aliases. Host tests must
also use freshly built engine/card packages to verify the actual package entry
points used by the server.

## Hosted interaction forms

The automated profile implements the existing `getInteractionView`,
`previewInteraction`, and `submitInteraction` protocol. Forms are generated from
all branches of the exhaustive native action codec, with contextual card
references, ordering, and damage allocation inputs. Optional fields expand from
player-selected choices. These are declarations to validate, not a claim that
every selectable combination is legal. Candidate identities come only from that
actor's allowlisted projection. Opponents receive no private decision form.

Previews require the exact state version and seated actor. They validate the
structured draft through the native reducer and return only form requirements
and validation status. Automatic rune payment runs the native bounded planner;
an incomplete search remains incomplete. It never sends the planner's resulting
state to a browser. The submitted draft is recomputed against the current state.

A ready payment plan commits through `execute_plan`: every native step must pass
before state, RNG, or retained history changes. Each native action remains in the
verified snapshot journal, so a single atomic command can advance the native
state version by several actions. Failed steps and snapshot limits preserve the
entire prior state. The host CAS supports this version increase.

The browser imports the isolated `automated-view-contract` export. It renders
that projection, uses the authenticated actor map, and submits protocol drafts.
It does not instantiate a rules engine or send a client state snapshot. The
`hosted-automated` simulator fixture is static server-produced data for UI checks;
it does not prove the hosted HTTP admission flow.
