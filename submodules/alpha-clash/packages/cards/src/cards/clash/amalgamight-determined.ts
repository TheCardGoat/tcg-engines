import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-determined.generated.ts";
import { graft, merge } from "../../authoring/synthoria.ts";
export const AmalgamightDetermined = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  keywords: ["fortitude"],
  keywordValues: { merge: 3 },
  alternateCost: merge(3),
  abilities: [graft("blue", "black")],
});
