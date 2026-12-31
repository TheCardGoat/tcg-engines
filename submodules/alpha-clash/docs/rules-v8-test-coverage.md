# Rules v8.0 implementation follow-up

Checked on October 8, 2026 against the owning rules skill's canonical v8.0
extraction and Appendix B. The shared checkout also contains other agents'
work. This record covers local engine behavior, not browser or hosted matches.

## Fixed and tested

- Ambush Site: friendly Alpha Hunter Attach bonus, once per trigger instance
  per turn, correct duration, and optional free attachment after an opposing
  Clashground leaves play. An initial-cost-three Weapon is excluded.
- Hooves of Havoc: reveal the top card on Victory; choose an attached ready
  Hooves to engage and take that card, or leave it on top/put it on the bottom.
  Arrow plays and activations buff the host. Moving a card within its deck
  does not duplicate its instance in deck order.
- Accrual and Weaponry Morphing: non-Clash Ambush, correct timing and activation
  costs, Synthoria target restriction, ordinary attachment costs and health
  loss, Daunting/Defeat effects. Neutral Synthoria fixtures isolate the host
  requirements; the Weapons are production card definitions.
- Augmented Capabilities: Unrivaled, Shadowblade host restriction, Bounty-based
  attachment discount, marked opposing Clash banishment, and a one-use Mecha
  Drailia activation discount. A real Shadowblade, Cyber Hunter consumes the
  discount; a second copy cannot reuse it.
- Morac, the Devourer: legal search candidates, reveal, optional failed search,
  and shuffle even when the search finds nothing.
- Counter Step: return priority to the defender after a counter resolves;
  each Counter - Attack ability instance is usable once per step. Real
  Warcry, Roaring Force copies prove the per-instance and next-clash bounds.
- Trigger - Attach: once per turn per instance, with stable identities for
  granted abilities. Real Mozzarella Sticks proves repeated attachment,
  separate copies, and the next turn.
- Exclusive cannot be granted or shared; printed Exclusive survives removal
  and suppression. The Genesis tests exercise the sharing boundary.
- Main Deck/Sideboard combined copy, Clash Buff, Unrivaled/Rivaled and
  Contender limits; Sideboard size 0–15. Rivaled does not impose an additional
  one-name restriction in v8.0.
- Typed deck-building restrictions for the affected cards (Ambush Site,
  Hooves, both Haven printings, Annihilation). Validation uses both Contender
  faces and does not enforce those restrictions as play conditions.
- Selective mulligan real-card regression added on top of the shared opening
  protocol implementation: retain unselected instances, replace the selected
  count, and reject a second mulligan.

Focused tests: `packages/engine/src/spec/catalog/authored-v8-errata.test.ts`
and `packages/engine/src/spec/v8-deck-construction.test.ts` (38 cases).
Existing generic sweeps now budget conditional attachment costs. Sweeps with
restricted cards use neutral Contender fixtures and defer construction proof
to the explicit construction suite.

## Still open

- The checked-in printed catalog has no cards implementing Empowerment, Omen,
  Graft, Accumulate, Conquer, Resonance, Siege, Shroud, Manifest, Merge,
  Affinity, or Toss. Names containing “Omen” are not the Omen subtype. These
  mechanics remain unimplemented and need verified card records plus behavior
  tests; the passing suite does not certify them.
- Deck restrictions are authored data. The new validator does not infer
  missing restrictions from unparsed text elsewhere in the catalog.
- The publisher's Clash Buff limits, Shroud payer wording, and Banished Zone
  classification conflict. See the rules skill's `source-review-v8.0.md`.
  No disputed interpretation was introduced in this follow-up.
- Simulator controls and hosted matches need separate proof. Engine tests
  alone do not verify their selection or payment flows.

## Verification

The engine suite passed: 244 files, 6,052 tests. The two new regression files
contain 38 tests. Engine and card-package TypeScript checks passed. The card
package's 9 tests, generated-manifest check, authoring-hygiene check, and
scoped whitespace check passed. These results apply to the shared local
checkout at the time of the check.
