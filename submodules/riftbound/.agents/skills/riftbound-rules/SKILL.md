---
name: riftbound-rules
description: Verify Riftbound costs, timing, errata, deck registration and printing changes against Riot rules. Use for card implementations, test design, official gallery refreshes and disputes about engine behavior.
---

# Riftbound rules

Use the [rules hub](https://playriftbound.com/en-us/rules-hub/) and check dates and
format before using a ruling. On 2026-12-21 the current documents were the
[Core Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf)
and [Tournament Rules](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/861752822d217edf37d9febaeaf77a7d924c1bb6.pdf),
both revised October 9. The July file in `references/tournament-policy` is historical.
Check the [November 23 ban update](https://playriftbound.com/en-us/news/announcements/radiance-ban-list-updates-effective-november-23-2026/)
for region, date and format exceptions.

1. Match the literal printing ID and full name. Compare the current English
   [gallery](https://playriftbound.com/en-us/card-gallery/), errata and existing
   authored overrides. Check the [preview review](../../../README.md#legacy-preview-review)
   when Riot shows a card before publishing its gallery record. Test preview
   behavior separately. Keep preview keys out of display data and registered
   decks until the official printings and rules have been reviewed.
   Base Energy is a number. Apply base cost changes before additional costs
   (CR 163.1 and 356.1).
2. For registration, check [constructed policy](../../../packages/types/src/constructed.ts).
   TR 601.2.d.2 permits an exact preconstructed deck at low OPL. Do not waive bans
   for a modified list. For Limited check the supplied pool under TR 602.1.b
   and the rules for blank battlefields under TR 602.3.d. These exceptions
   require the appropriate event context.
3. See [engine coverage](../../../docs/engine.md), [testing](../../../TESTING.md)
   and the [refresh procedure](../../../README.md#official-gallery-data).
   Exercise both the legal action and its nearest illegal case through public
   commands. Verify the resulting state and cite the applicable rule.
4. Run the card and engine tests, check official ruling bindings and compare
   the open behavior reviews. Never update human approval fingerprints from
   a passing test result alone. Record new gaps by printing ID.
5. Check [Riot's Digital Tools Policy](https://developer.riotgames.com/docs/riftbound)
   before publication. Keep the local refresh separate from distributing rule
   text, images or automated rules functionality. Record approval before release.
