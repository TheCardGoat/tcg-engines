# Alpha Clash implementation status

Run `pnpm run report:implementation-status` from [packages/cards](../packages/cards)
to get the current work list. It includes unmapped source records, cards without
authored modules, skipped ability segments, `Gap:` notes, and cards that need a
printed-text review.

One card can have several printings. Count unmapped source records separately
from unique cards. Check trigger declaration and resolution against the printed
text even when a card has no gap markers.

For the monthly update, follow the [printed card refresh](../tools/import-card-data/README.md).
Read the published and review counts separately. A definition in the review
export is available to fixtures. It still needs an exact approved face and
release checks before players can use it. Keep the release audit independent
of both the importer and the implementation report.

See [rules test coverage](rules-v8-test-coverage.md) for the open review items.
