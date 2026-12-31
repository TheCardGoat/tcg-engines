# One Piece catalog and tournament rules

Run the commands below in `tools/op-card-parser` in a disposable checkout
with the workspace dependencies installed. For a staged monthly update,
follow `.agents/skills/card-refresh/SKILL.md` in the private repository.

```sh
export OP_API_SNAPSHOT_DIR="$(mktemp -d)"
vp env exec --node 24 pnpm run snapshot:official
vp env exec --node 24 pnpm run import:missing --append-printings
vp env exec --node 24 pnpm run import:missing --append-printings --write
vp env exec --node 24 pnpm run import:missing --append-printings
```

The last plan must report zero cards, zero new printings and unchanged rules.
Keep the directory for replay. It contains catalog metadata and reference
URLs. It does not contain images. For a cached capture, `OP_HTML_DIR` must
contain `index.html`, one HTML file named by each series number, `policy.html`,
`blocks.html`, `restrictions.html` and `OP15-096.html` while the dash remains.

## Verify the installed packages

The engine tests use the current source. The backend can load an older
copy of the catalog from the compiled engine. Build all three packages
before checking a release. From `submodules/one-piece` run the following.

```sh
vp env exec --node 24 pnpm --dir packages/types run build
vp env exec --node 24 pnpm --dir packages/cards run build
vp env exec --node 24 pnpm --dir packages/engine run build
(cd packages/engine && bun test ./tests/packaged-refresh.test.mjs)
```

The monthly `--test` flow runs these steps. The Bun test checks each
definition, printing and image URL against source. Its second check uses
the [OP18-005 correction](https://en.onepiece-cardgame.com/news/notice_op18.html)
as a regression for the compiled engine.

```json
{
  "citations": ["8-1-3-3", "8-3-2-4", "https://en.onepiece-cardgame.com/news/notice_op18.html"],
  "behaviorConstraints": [
    "Count the controller's Kung Fu Jugon cards on the field during that player's turn."
  ],
  "testImplications": [
    "Play a copy opposite another copy. Check 1000 power, then 2000 after playing OP04-005. End the turn and verify the opponent gets 1000."
  ],
  "ambiguities": []
}
```

## Check the printing images

Run `vp env exec --node 24 pnpm run project:images "$ASSETS/public/one-piece/cards" --check`.
Use `--write` in the disposable checkout after verifying the asset branch.
Append `--queue-json` to either mode for the monthly review. The inventory
counts printing files and exact legacy copies separately.

- `art-review/shared-id` names printings with different files under one art
  ID. Compare the illustrations. A scan can change the bytes without
  changing the artwork. Kalifa has three distinct illustrations. Keep
  `OP03-081`, `OP03-081_OP04` and `OP03-081_p1` separate.
- `art-review/shared-file` names different art IDs with identical files.
  Compare the physical edition, finish and illustration with the supplied
  archive. The [first](https://en.onepiece-cardgame.com/products/boosters/prb01.php)
  and [second](https://en.onepiece-cardgame.com/products/boosters/prb02.php)
  premium boosters include alternate illustrations. A foil finish can also
  share a scan. Keep the saved printing IDs. Change the art link only after
  checking the edition. Never use a matching name alone to fill a gap.

## Source and review boundaries

- [Bandai English](https://en.onepiece-cardgame.com/cardlist/) is the primary
  list. For missing promo numbers also check English Asia
  [promotions](https://asia-en.onepiece-cardgame.com/cardlist/?search=true&series=556901)
  and [limited products](https://asia-en.onepiece-cardgame.com/cardlist/?search=true&series=556801).
  Keep regional illustrations separate from a primary number already in the
  English list. Verify eligibility dates and event language separately.
- The English listing has no block value for OP15-096. The
  [English Asia entry](https://asia-en.onepiece-cardgame.com/cardlist/?search=true&freewords=OP15-096)
  and [Japanese entry](https://www.onepiece-cardgame.com/cardlist/?search=true&freewords=OP15-096)
  show block 4. The fallback checks the number and English name. Any other
  missing block stops the capture.
- Review [Standard and Extra](https://en.onepiece-cardgame.com/topics/013.php),
  [block changes](https://en.onepiece-cardgame.com/news/blockicon-card.html)
  and the full [active restrictions](https://en.onepiece-cardgame.com/news/restriction.html).
  Dates and lists come from the snapshot. Standard rotates on April 1.
  Extra uses the whole pool. Both enforce bans and banned pairs by number.
  Practice checks construction only. Sealed keeps its own rules.
  A new individual restriction, unknown date range or changed list structure
  requires review. Regenerate `regulations.generated.json` through the importer.
- Check the [official notices](https://en.onepiece-cardgame.com/rules/) separately
  from the rules PDF. On December 20, 2026 the English list still disagreed
  with [Law](https://en.onepiece-cardgame.com/topics/notice-op14-009.php),
  [Otama](https://en.onepiece-cardgame.com/news/notice-op16.html) and
  [Kung Fu Jugon](https://en.onepiece-cardgame.com/news/notice_op18.html).
  `src/errata.ts` accepts the reviewed and superseded fields for all English
  illustrations, checks existing cards before skipping them and preserves the
  raw capture. For another change, review each affected ability and printing,
  add a regression through player actions and update the monthly notice
  date and text hash after review. Keep the public card text and parser in sync.
- Check every printed clause even when the import reports no unparsed text.
  P-160 exposed a dropped search before a parsed discard. Add parser and
  [player-action tests](../../docs/rules-test-coverage.md#conventions)
  before recording evidence in the type inventory. Run the parser, cards and
  engine suites and the adapter deck checks. Repeat the monthly comparison
  after applying reviewed changes in the owner.
