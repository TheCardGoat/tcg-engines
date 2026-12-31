# Cyberpunk card scraper

The scraper writes the official card catalog to `packages/cards/src/generated.ts`.
It joins card FAQs from the separately loaded `/faqs/cyberpunk?scope=card` feed
by the card's official external ID. Detail-record `rulings` remain the source
for any printing-specific rulings or errata.

## Refresh all records

Run `pnpm run scrape` from this directory. The full refresh requires the
complete FAQ feed and validates the incoming pages. It preserves prior IDs
and historical previews. The CLI writes and formats a temporary file before
it replaces the tracked snapshot. Repeat the command and compare bytes.

For new printing IDs, review the exact treatment, artist, edition and public
availability before updating `artwork-manifest.ts` and `card-metadata.ts` in
`packages/cards/src`. The manifest identifies a printing. Check the assets
repository separately for the actual file. Verify missing faces by printing
ID and include the source URLs in the review list. Use the
[authoring command](../parser/README.md) for new behavior candidates.

## Review and localize rulings before a PR

1. Run `vp run scrape:faqs` from this directory to refresh the separate FAQ
   feed without changing card or printing data. `vp run scrape` refreshes both.
2. Review each new English question and answer against the official card page.
3. Use AI to draft translations for German, Spanish, French, Italian, and Brazilian Portuguese. Review game terms, numbers, timing, and printing scope by hand.
4. Use `translations/card-faq-drafts.json` as the review queue. These AI drafts
   are not loaded by the card page. Compare each translation with the official
   FAQ and, where available, official localized printings. In particular,
   translate card types consistently with the printed language.

5. Add each reviewed set to `packages/cards/src/rulings.ts`, keyed by official ruling ID. Copy the exact English source question and answer into the entry. The type requires all five translations.
6. Run the scraper and card, API, and web checks. Check the card page in each language and switch printings. A changed English source invalidates the saved translations; the page labels the English text until it is reviewed again.

## Development

- Install dependencies:

```bash
vp install
```

- Run the unit tests:

```bash
vp test
```

- Build the library:

```bash
vp pack
```
