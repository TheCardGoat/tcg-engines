const CARD_BACK_BASE = "https://cdn.tcg.online/public/riftbound/simulator/card-backs/v1";
// Content revisions also avoid stale CDN misses from a browser opened before upload.
export const RIFTBOUND_MAIN_DECK_BACK = `${CARD_BACK_BASE}/main-deck.webp?v=861f8bc54dcc`;
export const RIFTBOUND_RUNE_DECK_BACK = `${CARD_BACK_BASE}/rune-deck.webp?v=2bddcce1f21f`;

/** A hidden rune stays identifiable as part of the separate Rune Deck. */
export function riftboundCardBack(cardType?: string, zone?: string): string {
  return cardType?.toLowerCase() === "rune" || zone === "runeDeck" || zone === "runes"
    ? RIFTBOUND_RUNE_DECK_BACK
    : RIFTBOUND_MAIN_DECK_BACK;
}
