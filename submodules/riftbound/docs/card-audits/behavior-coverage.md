# Riftbound card behavior test audit

The audit covers all 1,101 canonical cards: 1,092 have reviewed colocated
behavior tests and nine are vanilla. A test counts as behavior evidence only when it
sets up the necessary state, uses legal public actions to exercise the card,
and checks the resulting game state, choices, or legal actions against the
printed ability. A definition assertion, card ID reference, or passing test
file alone does not establish coverage. Review every printed ability and its
important boundaries, including triggered, activated, passive, and keyword
behavior. Card tests belong beside their canonical definitions.

Use `node scripts/behavior-test-inventory.mjs` for review leads, or add `--json`
to get every canonical card and the test files that literally reference one of
its printing IDs. This search can miss indirect references and can include cards
used only as fixtures. It does not classify any card as tested or untested.
Empty authored behavior also does not prove a card is vanilla: basic runes use
engine resource actions and Reflection has copy behavior.

The manually maintained `behavior-reviewed.json` records the cards reviewed so
far. `node scripts/behavior-test-inventory.mjs --unreviewed` lists every card
without a current review and exits with status 1 when any are pending. Each
record is tied to the reviewed printed text, definition and test content. A
change to any of these requires another review.
The fingerprint does not track shared engine code or helper changes, and is not
proof of test quality. Review those changes separately.

After manually checking a card and running its test, record it with
`node scripts/record-behavior-review.mjs <canonical-id> behavior-tested`.
For a manually checked vanilla unit, use `vanilla` in place of
`behavior-tested`. The recording command does not assess test quality.

The nine reviewed vanilla cards are Playful Phantom, Mega-Mech, Mountain Drake,
Shipyard Skulker, Vanguard Sergeant, Recruit (DE), Recruit (NX), Recruit (ZN),
and Recruit. Their imported rules and effect text are empty, their definitions
have no authored behavior, and their IDs have no card-specific engine handling.

Shared engine tests can cover interactions among cards. A card reference in a
shared test does not by itself establish behavior coverage. Reflection also has
a shared suite in `packages/engine/src/reflection-copies.test.ts`.
