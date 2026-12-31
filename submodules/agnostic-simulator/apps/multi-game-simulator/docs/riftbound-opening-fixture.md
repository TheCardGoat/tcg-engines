# Assisted opening fixture

Use the existing Riftbound bot preview server:

`http://127.0.0.1:5195/?mode=manual&opening=1`

This manual-only fixture starts each seat with an empty hand and Champion zone,
three battlefields, 40 main-deck cards, and 12 runes. It uses official catalog
identities and artwork. The repeated card list is a presentation fixture, not a
validated tournament deck. It does not import the automated engine or change
stored matches.

Expand the match sidebar if needed, then use **Opening setup**:

1. Select a battlefield, review, and confirm. Only that field stays face up;
   unused fields remain face down in the same pile.
2. Inspect the deck, select a Champion unit, review, and confirm. The remaining
   main deck is shuffled through the manual command path.
3. Draw the opening four cards.
4. Select zero, one, or two cards for mulligan, then review and confirm.

The board stays in place. Setup controls use the existing sidebar and no modal.
Switch seats to repeat the flow. Reloading this URL resets only this local fixture.
