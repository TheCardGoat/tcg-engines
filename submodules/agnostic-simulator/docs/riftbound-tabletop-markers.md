# Riftbound tabletop markers and attachments

The manual tabletop records player-resolved state. It does not pay card costs,
resolve abilities, determine battlefield control, kill lethal units, or decide
when a combat ends. These controls complement the separate rules engine.

## Rules and presentation

Source: [Riot Core Rules, October 9, 2026](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf),
linked from the [official Rules Hub](https://playriftbound.com/en-us/rules-hub/).

| State | Rules constraint | Tabletop representation |
| --- | --- | --- |
| Buff | Normally one per unit, +1 might; spent separately; removed when leaving play (§702–705). | Buff switch; included in the current might badge and inspection breakdown. |
| Empowered | Normally binary; no inherent might bonus; some effects permit multiple (§442, §827). | Spark symbol on a violet-accented tab, switch, and an explicit count for exceptions. Card-dependent benefits are recorded through the other controls after resolving the effect. |
| Damage | Marked damage is separate from might; healing occurs at combat cleanup and turn end (§142–143, §468). | Centered crimson damage counter and numeric editor. Never subtracted from displayed might. |
| Might adjustments | Current board might includes effects; non-board units use printed might (§708–711). | Separate turn-long and other signed adjustments. The current might badge combines them; inspection explains each source. |
| Other counters | Counters can have distinct names and values (§741–743). | Named numeric counters, e.g. XP. |
| Hidden | A battlefield has a separate facedown zone; its card is not a unit in play. Normal Hidden uses cost, control, capacity, and next-turn restrictions (§107.3, §422, §811). | Explicit Hide destination, face-down card with Hidden marker, private owner inspection, explicit reveal, excluded from unit/might totals. Revealed when moved out of its facedown zone. |
| Gear | Attached cards sit under the host with their effect boxes visible; move with the host, but ready/exhaust separately. Detach in place if the host leaves the board (§435–436, §718–719). | Tucked card stack, public inspection, explicit attach/detach selector. Printed might bonuses are included in the host's might. |

Riot also illustrates equipment placement in the
[Spiritforged patch notes](https://playriftbound.com/en-us/news/rules-and-releases/riftbound-core-rules-spiritforged-patch-notes/),
and explains Empowered in the
[Vendetta patch notes](https://playriftbound.com/en-us/news/announcements/core-rules-vendetta-patch-notes/).

## Controls

Select one of your cards and open **Markers & gear**, or use that control in
card inspection. Attached cards remain separately selectable at their exposed
edge and through their host's inspection. Resolve costs before recording a
marker or attachment. Cross-player attachments can be recorded when an effect
permits them; this does not change the gear's owner.

The board exposes up to three tucked gear cards to preserve space for units;
the host's gear count and inspection include every attachment. Markers follow
the card's hover, exhaustion, and movement.

Damage is a red token centered on the card. The existing printed-style might
badge shows current total might. A small plus or minus at the lower-right of
its might glyph indicates an increase or decrease from printed might; there is
no separate modifier badge. Inspection explains the combined Buff, attached
gear, turn-long might, and other recorded adjustments. Clipped dark status tabs straddle
the top-left edge of the card.

Empowered uses a purple four-point spark; Tank uses a tower silhouette;
Ganking uses crossing movement arrows. Counted tabs expand horizontally with the number beside the symbol; damage uses a minimal crimson backing. The DOM inspector and board textures use the same vector artwork. Other supported ability icons include
Assault (sword), Shield, Deflect (redirecting arrow), Backline, Deathknell,
Weaponmaster, Hunt, and Ambush. These ability pictograms are simulator symbols,
not official Riftbound glyphs. Tooltips and inspection provide full names.

Standalone printed keywords and attached gear's standalone effect keywords
appear automatically. Conditional mentions are not treated as active abilities.
Use **Granted abilities** to record temporary or conditional abilities after
resolving the effect; remove the marker when it stops applying. This is a
visual record and does not execute the ability. The catalog's explicit keyword
metadata is supported; standalone bracketed declarations provide the fallback
for catalog entries whose keyword metadata is empty.

**Clear your marked damage** is the explicit combat-cleanup/healing control.
**Clear your turn markers** clears that seat's damage and turn-long might;
it preserves Buff, Empowered, other might adjustments, and custom counters.
Both players perform their own cleanup. No cleanup is inferred from Start turn.

Conditional bonuses (Empowered effects, Assault, Shield, battlefield effects,
changes to a Buff's usual +1 value, etc.) use the signed might editors; they
are not inferred from text. Remove such recorded adjustments when their
conditions stop applying. The existing manual model tracks owners, not a
separate controller, so control-changing effects need player coordination.

## Fixture and verification

In the owning simulator's local Riftbound fixtures, open the match panel and
choose **Buffs, gear & hidden**. Both players get a unit with a Buff, two marked
damage, +2 turn might, two attached Protector's Shields, an Empowered base unit with manually granted Ganking,
and a Hidden Blade in a battlefield's facedown area. Switch player to inspect
the other seat's private card. The layout uses the same card components,
selection, drag/drop, and action reducer as the normal manual board.

Focused tests cover marker validation and cleanup, attachment movement and
independent rotation, detach-on-zone-exit, Hidden reveal and inspection privacy,
combined might without damage/Empowered inflation, serialized adapter dispatch,
and per-viewer identity redaction. Browser validation exercises marker editing,
gear inspection, owner-only Hidden inspection, and desktop/mobile presentation.
Hosted networking, authentication, and persistence are outside these local checks.

## All card states visual fixture

Open `/riftbound/simulator/tests?fixture=card-states` in the simulator, or
`http://127.0.0.1:5194/?fixture=card-states` in the isolated local preview.
The playmat panel also provides **All card states · reset** and an expandable
**All card states guide** listing examples in zone order.

The board contains 30 named examples, plus a Hidden card for each player and
attached gear. It covers all currently supported keyword badges, ready/rested,
Buff, positive/negative/zero/cancelled might, turn might, damage 2/12,
Empowered 1/12, gear 1/2/4, custom counters 2/123/−12, stacked markers, and
face-down visibility. These are presentation stress cases, not a legal match.
Cards deliberately share Adaptatron's art to make visual differences easy to
compare; inspection titles identify each case.

Select a card and **Inspect**, then use **Markers & gear** to experiment.
**Switch player** changes which examples you can edit and whose Hidden cards
you can inspect. **Artwork unavailable** tests the same examples with textual
fallbacks. Reset restores the initial examples and artwork. Reloading the direct
URL also restores the full board.
