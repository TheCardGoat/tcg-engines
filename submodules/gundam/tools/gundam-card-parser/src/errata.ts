// Keep the publisher snapshots verbatim. Apply reviewed corrections before
// comparing or generating card text. A new wording must still reach review.
export function reviewedUnitEffect(cardNumber: string, text: string): string {
  // https://www.gundam-gcg.com/en/news/02_193.html
  if (!/^ST12-001(?:[-_]p\d+)?$/i.test(cardNumber)) return text;
  return text.replace(
    /^(【During Pair[･·]Lv\.5 or Higher Pilot】)(?=During your turn, when this Unit destroys an enemy Unit with damage,)/,
    "$1【Once per Turn】",
  );
}

export function reviewedUnitTraits(cardNumber: string, traits: string[]): string[] {
  // The card list still prints (Zeon). Only correct the superseded value.
  // https://www.gundam-gcg.com/en/news/01_204.html
  return /^T-013(?:[-_]p\d+)?$/i.test(cardNumber) &&
    traits.length === 1 &&
    traits[0]?.toLowerCase() === "zeon"
    ? ["cyclops team"]
    : traits;
}
