# Official card FAQ coverage

The 2026-12-17 audit checked the [official card FAQ feed](https://api.netdeck.gg/api/faqs/cyberpunk?scope=card), linked from the [rules FAQ](https://cyberpunktcg.com/rules-faq). It contains 286 English FAQs for 142 cards. Every FAQ ID, question, and answer matches the downloaded catalog in `packages/cards/src/generated.ts`.

`tools/scraper/src/index.ts` already downloads card FAQs and joins them to all matching printings. Run the scraper's `scrape:faqs` task to refresh only the FAQs. A new or changed FAQ must then be reviewed and linked to behavior tests.

## Coverage check

[The consolidated inventory](card-faq-inventory.md) lists all questions, answers, source IDs, and unit tests. Its source file, `card-faq-coverage.json`, groups 286 FAQs into 278 entries. Three groups share identical questions and answers across cards. Each source ID has its own test mapping. The audit maps 281 FAQs to behavior tests. Five source conflicts remain unresolved. Their tests describe current behavior and do not count as verified FAQ coverage.

To refresh the readable inventory after changing the manifest, run `node tools/check-card-faq-coverage.mjs --write-inventory`. CI rejects a stale inventory, duplicate wording in separate groups, duplicate source IDs, and source FAQs that lost their test mappings during consolidation.

Run these checks from this workspace.

```sh
vp run ci:faq
vp run ci:check
```

`ci:faq` executes the files referenced by the manifest. The check requires every referenced test to pass. `ci:check` runs formatting, lint, types, catalog layout, and the full suite, then verifies the same references against the test report. The manifest check rejects missing, duplicate, or changed scraped FAQs, missing test files, and test titles that were not executed or did not pass. It does not infer test quality from titles; review must confirm that the assertions test the stated ruling.

The tests cover game behavior through the local engine. Some FAQs describe hypothetical interactions that current cards cannot produce. The Judy QUICK scenario adds QUICK to an otherwise unchanged real Program. The simultaneous Meredith swap scenario supplies one engine event for two friendly Gigs. These prove those rule boundaries, rather than a current retail-card combination. These tests do not prove browser presentation, hosted matches, or deployment.

## Unresolved source conflicts

| Card | FAQ | Current source and behavior |
| --- | --- | --- |
| Appetite for Destruction | Choose a Unit when the Program is played. | Retail text applies to the next friendly Unit that wins by 3 or more. It has no selection when played. |
| Dying Night: V's Pistol | The delayed Ready still occurs if the host leaves play. | Retail text gives a separate end-of-turn ability to the equipped host. The current engine requires that host and Gear to remain in play. |
| MT0D12 Flathead | The Rival can block while the attacker still has less Street Cred. | The printed restriction prevents blocking while the attacker has less Street Cred. The FAQ states the same comparison before and during React. |
| Overwatch: Panam's Gift | A pending Faceplate trigger resolves after Overwatch moves the Gear. | Overwatch discards a card and defeats a Unit. Panam Palmer: Nomad Cavalry moves Gear. The test verifies the pending trigger with Panam. |
| Safety Override | Choose a Unit when the Program is played. | Retail text applies to the next friendly Unit that loses a Fight. It has no selection when played. |

Each conflict entry links the source and a test of current behavior. Keep the five entries separate from verified coverage until the source conflicts are resolved.
