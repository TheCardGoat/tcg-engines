# Riftbound rune area

The board is still the manual tabletop. Rune actions record player-directed steps;
they do not run the automated engine's phases, priority, card costs, or triggers.
The separate automated engine owns those rules. No changes to that engine are
needed for this presentation. Pool spending and clearing are explicit controls.

## Rules basis

[Official Core Rules, October 9, 2026](https://cmsassets.rgpub.io/sanity/files/dsfx7636/news_live/5c7946f7c3b8c6e0faff85ab6dadc6d2e721ea94.pdf),
verified against the [Rules Hub](https://playriftbound.com/en-us/rules-hub/).

- 164: basic runes exhaust for one Energy or recycle for one matching domain Power.
  Recycling does not require readiness and does not also generate Energy.
- 417: runes recycle to the bottom of their owner's Rune Deck. Sequential choices
  preserve that order. A simultaneous multi-rune effect's owner-chosen ordering is
  handled by the automated engine; this tabletop uses individual rune commands.
- 431: channel from the top, ready unless instructed exhausted, as many as possible.
  A normal Channel Phase channels two; the second player's first duel turn adds one.
- 167: both players' unspent pools clear at the start of each Main Phase and at turn
  end. The manual tabletop exposes Clear pool; it does not infer a phase boundary
  from a card move or the player-declared Start turn marker.

## Interaction and presentation

Click/tap the deck for channel counts, shuffling, or readying; click/tap a public rune for its
basic abilities and inspection. Shift-click preserves generic selection. Dragging
an owned basic rune to its Rune Deck recycles it for Power. Nonbasic runes retain
inspection and manual manipulation without invented basic abilities. Hover,
context menu, and Shift+Enter inspect public cards. Opponents and read-only viewers
can inspect but cannot modify another player's runes.

The mirrored, screen-space area uses the shared CardFace, pointer drag/drop,
Mantine popovers and inspection modal. The rune bank scrolls when crowded;
long-press starts touch dragging so swipes can scroll. Both hands remain in their
existing independent screen-space layer.

Confirmed state changes drive measured card/deck flights and flips, exhaust/ready
rotations, and layout motion. Flights are outside the scrolling container and
clamped to its visible bank when their destination is scrolled away. Shared reveal,
card movement, deck shuffle, resource gain and spend sounds use the simulator audio provider,
volume and sound-pack settings. Reduced motion and animation-off remove transfers;
read-only navigation is silent and snaps to its state. Initial hydration and fixture
resets do not trigger sound. No runtime assets or external audio downloads were added.

## Focused validation

- `riftbound-tabletop/src/runes.test.ts`: ordering, exhausted runes, short/empty
  decks, resource payments, ownership, hidden cards, snapshots, nonbasic rejection.
- Server adapter tests cover parsed commands, projected public pools, hidden rune
  decks, invalid payments, and undo barriers after revealing a channelled rune.
- `rune-feedback.test.ts` covers cue selection and hydration suppression.
- `RiftboundRuneArea.test.tsx` verifies confirmed-action flights and audio, duplicate
  suppression, replay silence, transfer cancellation, keyboard inspection,
  animation-off/reduced-motion preferences, and concealed-rune controls.
- Owning fixture at port 5194: channel, exhaust, recycle, inspection, overflow,
  desktop/mobile presentation, and read-only controls. Checked up to 12 runes,
  drag-to-deck recycling, domain Power spending and empty-deck channeling.
  No platform service needed; hosted transport was not exercised.

## Resource widget and fixture scenarios

The crest above each rune bank shows ready face-up runes / total runes on board.
It counts readiness, not generated Energy. Available basic-rune Energy capacity
and counts by domain remain in the tap/click breakdown.
A separate ribbon appears only for a nonempty Rune Pool. Universal Power uses Riot’s official rainbow glyph and is counted once, separately
from domain Power. The published source is
`https://assetcdn.rgpub.io/public/live/riot-shared/player-experiences/riot-glyphs/rb/latest/rune_rainbow.svg`.
Unspent Energy and Power use compact icon-only groups, with a divider between
them. Resource names remain in tooltips, accessible labels and the breakdown. Energy uses the actual printed gold frame from Albus Ferros (OGN-230),
windowed from its official scan in CSS; the numeral remains dynamic. Rune
readiness uses the simple ready/total ratio. Full names remain accessible in the breakdown. Energy and Power
are never combined into one total.

Tap/click the crest for ready/exhausted counts, recycling potential, the exact
pool breakdown, single-resource spending, and clearing. The effect disclosure
lets the owning player explicitly add Energy, domain Power, or Universal Power;
it does not execute arbitrary card effects or their restrictions. Nonbasic and
concealed runes are excluded from calculated basic-rune capacity. Public nonbasic
domains can still contribute to the displayed on-board rune counts.

At `http://127.0.0.1:5194/`, open the match panel and use **Rune test setup**:

- Mixed domains: six Body/Mind runes, one exhausted, empty pool.
- Unspent resources: the same board with Energy, Body/Mind Power and Universal Power.
- All exhausted: zero ready Energy capacity, with runes still recyclable.
- Empty board: twelve runes in the deck, available to channel.
- Crowded: twelve runes across all six domains and all pool resource types.

These are presentation fixtures, not legal constructed decks. The widget remains
inspectable in Read-only preview with no mutation controls. Component tests cover
capacity explanation, pool spending, explicit additions, and opponent/read-only
permissions; tabletop and adapter tests cover Universal Power, atomic invalid
payments, safe integer limits and catalogue casing. Desktop and 390×844 browser
checks cover the five scenarios, mobile channeling, exhaust/spend/recycle and
manual Universal Power additions. The resource breakdown scrolls within the
viewport for large pools. Hosted transport and automated game phases are outside
this local validation scope.
