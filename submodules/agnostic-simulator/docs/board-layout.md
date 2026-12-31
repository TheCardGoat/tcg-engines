# Fitted board layouts

`@tcg/simulator-presentation/board-layout` provides `fitBoard` and
`fitBoardProfiles`. Both are pure functions. Games supply dimensions and useful
playing area; the shared package has no field, seat, card, or game-rule knowledge.

## Geometry contract

1. Measure the available container after the viewport shell applies safe areas.
2. Reserve game-owned HUD space using that container measurement.
3. Supply fixed-proportion layout profiles. `fitBoardProfiles` selects the one
   with the largest displayed playing area. Input order breaks ties.
4. Render its returned rectangle with one uniform scale. Unused space is mat.
5. Use the same profile for the orthographic camera and DOM/input geometry.
   Do not independently clamp camera width or use CSS viewport units for zones.
6. Set Fiber's camera `manual: true` when the game owns its frustum. Otherwise
   Fiber's resize handling can overwrite the game-defined projection.
7. Resize all layers together. Do not animate individual field widths or offsets.
   A state-change animation needs its own coordinated scene transition.

Riftbound's `board-layout.ts` defines wide (2:1), balanced (1:1), and portrait
(2:3) fields. It accounts for two or three fields, both bases, gaps, and player
bands. Its camera, card hit areas, field frames, and resource rows share those
dimensions. After fitting the fields, unused vertical space extends both bases.
The outer 24 CSS pixels may sit beneath the hands; field scale and center remain
unchanged. Base cards fit their row instead of inheriting a field-card size cap.
Device flags still control HUD density, not battlefield proportions.

## Artwork contract

`@tcg/simulator-presentation/board-artwork` renders a complete composition with
uniform containment. Pass actual source dimensions. Resolution variants must
have the same aspect ratio and composition; the component emits `srcset` and a
`sizes` value derived from the fitted image width. Use different source groups
for different compositions, selected by the game layout profile.

Riftbound's optional `environment.artwork[profile.id]` holds versioned sources.
The existing 1536×1024 assets remain the default. They are fully visible, with
mat around them when their aspect differs from the field. Full-bleed art requires
new compositions that match the profiles; resizing existing files does not add
detail. Publish those files through the sibling assets repository before changing
the catalog. Do not include labels, frames, or counters in the raster.

Choose source resolution from displayed CSS dimensions and display density.
Keep SVG borders and DOM text independent of canvas pixel density. Canvas DPR
is a separate GPU-quality budget and cannot sharpen DOM background images.

## Validation

- Sweep container sizes, including narrow/tall and short/wide extremes.
- Check two and three fields, populated bases, rotated cards, and attachments.
- Assert that every playing zone fits the camera and preserves its profile ratio.
- Compare artwork, SVG frames, and drop-target rectangles in the browser.
- Exercise card inspection and movement after resizing; inspect at browser zoom
  and on high-density screens before a full device-support claim.
- Check safe areas on a real phone. CSS viewport emulation alone does not prove them.

Fixed proportions cannot make unlimited cards readable on a tiny surface.
Existing inspection and zone browsing remain available; a focused-field mobile
interaction is a separate product decision, not a reason to distort the board.
