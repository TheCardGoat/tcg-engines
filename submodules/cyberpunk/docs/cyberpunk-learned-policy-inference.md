# Learned-policy inference in the engine (2026-12-23)

The OpenSpiel campaign trains policies that could not play outside the
training bridge: the observation encoder, canonical action ids, legal-set
enumeration and temperature rules all lived in
`tools/openspiel/src/`, so no engine-side consumer could evaluate a
checkpoint without a second, drifting implementation. That changed, split by
audience.

`packages/engine/src/automation/learned/` — pure encoding, safe inside the
automation boundary (the boundary test keeps scanning it):

| Module | Contents |
| --- | --- |
| `action-space.ts` | `ACTION_SPACE_SIZE` (65536) and `ActionEncodingVersion` (1 legacy / 2 semantic-gig) |
| `observation.ts` | the 260-feature seat-relative observation (`encodeObservation`), the 82-feature prefix and `isOrdinaryActionObservation` |
| `canonical-action.ts` | canonical command ids, FNV-1a slot hashing, `assignSlots` (with legacy-slot preservation), `cardIdent` / `gigIdent` |
| `policy-temperature.ts` | `policyTemperature` / `policyExponentials` and ordinary-temperature validation |

`packages/engine/src/learned/` — driver/adapter-facing decision code, which
reads the authoritative state through the public `validateCommand` and
`LocalEngine` exactly as the training bridge does:

| Module | Contents |
| --- | --- |
| `legal-actions.ts` | the validated legal set per decision: candidate enumeration, bounded scry partitions, atomic adjustGig values, greedy-resolver and concede escape hatches, slot assignment |
| `policy.ts` | inference: `decodeLearnedPolicy` (base64 float32, linear or one-hidden-layer relu), `quantizedObservation` (uint8 round-trip, as training stored it), `learnedPolicyExponentials` (mulligan + ordinary temperatures), `chooseLearnedPolicyCommand` (materialize → score → sample with a caller-supplied rng) |

The OpenSpiel bridge imports all of this from `@tcg/cyberpunk-engine`; it no
longer carries its own copy. Parity between training and inference is
therefore structural — one implementation exercised by both sides' tests
(the bridge's features/canonical/policy-temperature tests now import the
engine exports) — and was verified behaviourally: 590 bulk self-play games
(400 random, 150 greedy, 40 tactical-vs-greedy) produce a bit-identical
fingerprint before and after the move.

## What this deliberately does not do

- **No strategy registration.** A learned policy is not in the automation
  registry, `currentPromotion` is untouched, and
  `DEFAULT_AUTOMATED_ACTION_STRATEGY_ID` stays `expert-oracle`. The
  `createLearnedPolicyStrategy` wrapper below is built explicitly by its
  caller and is not registered either. Mounting one at runtime needs a
  weights-delivery decision (env/config/match option) that belongs to the
  owner; `BotActionOptions` currently has no channel for it anyway.
- **No promotion claim.** The only sanctioned path to players is to export
  the checkpoint's weights (`np.savez` payload → float32 → base64 of `w1`
  then `w2`, matching `decodeLearnedPolicy`), evaluate the chooser through
  `@tcg/bot-lab` against the incumbent, and only then decide. The lab half of
  that path exists now (next section); what it measured is recorded in
  [the strategy round](cyberpunk-ai-strategy-round-2026-12-21.md).

## Lab wiring (2026-12-23)

- `packages/engine/src/learned/strategy.ts`: `createLearnedPolicyStrategy(policy, { name })`
  wraps a decoded policy as an `AIStrategy`. `decideAction` and all fourteen
  pending-choice resolvers call `chooseLearnedPolicyCommand` with the
  harness rng, so `runAutoMatch` and `@tcg/bot-lab` play a full game with real
  inference. It insists on the authoritative `LocalEngine` (an `instanceof`
  check, not a cast) and reports `stuck` otherwise; the harness then
  concedes, as training did.
- `tools/openspiel/python/export_spec.py --checkpoint <checkpoint.npz> --out <spec.json>`
  writes the
  `LearnedPolicySpec` (`weightsBase64`, `obsSize`, `hidden`, `numActions`,
  `actionEncodingVersion`, temperatures) through the same `read_checkpoint`,
  encoding and temperature rules the
  bridge's `load_checkpoint` applies. On the round's selected checkpoint the
  decoded weights hash to `d720cd4f…`, the value the bridge panels record.
- `@tcg/bot-lab`: a Cyberpunk candidate manifest may carry the spec in
  `changes.learnedPolicy`. The adapter mounts it unregistered and without
  deck-profile binding (the policy makes its own mulligan and gear
  decisions), and marks it not production-eligible, because nothing in
  production can deliver weights to the registry. The policy reads only the
  acting seat's view, so its `informationPolicy` is `public`, and measuring
  it against `expert-oracle` takes `evaluate --cross-policy`, which forces an
  `inconclusive`, non-promotable verdict.

## Smoke tests

`packages/engine/tests/automation/learned-policy.test.ts` drives a full game
with a decisive linear policy through `chooseLearnedPolicyCommand` and
asserts every applied command is engine-legal, the opening choice follows the
mulligan temperature, and the chooser reports null only at game end.
`learned-strategy.test.ts` drives one through `runAutoMatch` with the wrapper:
no illegal command, the same seed gives the same final state, a context
without the authoritative engine reports `stuck`, and real pending choices
are answered with legal commands.
