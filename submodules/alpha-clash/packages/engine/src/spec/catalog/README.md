# Alpha Clash card behavior tests

Production behavior is authored in `packages/cards/src/cards`, one module per
card. Printed identities come from `packages/cards/src/generated`. Tests use
`Spec` and public engine commands; neutral fixture cards may isolate an effect.

The body and keyword sweeps test common entry, combat, and keyword behavior.
They are not proof that every line of every card works. `kind: "unparsed"`
marks an effect the engine does not execute. A generic sweep can pass with
such an effect missing.

Focused `authored-*.test.ts` files must assert printed results, choices,
payment, timing, and rejection boundaries. Expected values must come from
printed text and current official errata, not from the implementation's own
selectors. Sending to Oblivion, defeat, and banishment are distinct events.

The v8.0 regression tests in `authored-v8-errata.test.ts` cover Ambush Site,
Hooves of Havoc, Accrual, Weaponry Morphing, Augmented Capabilities, Attach
limits, and Counter Step priority. `../v8-deck-construction.test.ts` covers
combined Main Deck/Sideboard limits and specified Contender restrictions.
`../opening-mulligan.test.ts` covers the declaration and selection protocol.

This is local engine proof. It does not establish simulator interaction,
hosted-match, or deployment behavior. Missing card data and unresolved official
rule conflicts are recorded in the rules skill's `source-review-v8.0.md`.
