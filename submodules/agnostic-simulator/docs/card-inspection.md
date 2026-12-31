# Card inspection

DOM inspections should compose `CardInspectionDialog` and `CardInspectionLayout`
from `@tcg/simulator-ui`. Riftbound and Cyberpunk use `presentation="immersive"`:
artwork floats over the dimmed board, with no visible modal title bar or panel
background. The shared component owns focus, Escape, outside dismissal, the close
control, reduced motion, safe-area spacing, and responsive layout.

Supply the card name as `title` for the accessible dialog label. Supply `artwork`
and game-owned details to the layout, plus `aspectRatio` for landscape cards.
Keep artwork proportions intact. Details move beside the card on desktop and
short landscape screens and scroll independently below it on phones. The
`accent` prop and game-specific detail styles provide theme without duplicating
the modal shell. Optional `closeAdornment` supports Cyberpunk's existing timer.

Games own visibility checks, image fallbacks, current stats, attachments and
legal actions. Never hand the inspector an entity the viewer cannot see.
Riftbound's marker editor uses the shared focus layer plus one for its nested
popover. Other existing standard dialog consumers retain their current layout.

Alpha Clash uses `CardInspectionControls` from
`@tcg/simulator-presentation/inspection`: its inspected card remains in the 3D
scene. Preserve that scene animation and shared input handling rather than
adding a duplicate DOM image. It follows the same card-first presentation.

Validation uses the owning simulator's local fixtures. Riftbound's **Buffs,
gear & hidden** fixture covers the stat readout and attachment navigation;
**Artwork unavailable** exercises its textual fallback. Cyberpunk's inspection
and mobile-target tests cover public/hidden visibility, attachment navigation,
outside dismissal and the fifteen-second timer. Shared dialog tests cover
accessible naming and dismissal while keeping standard dialog consumers intact.
