import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-forming-together.generated.ts";
import { graft, merge } from "../../authoring/synthoria.ts";
export const AmalgamightFormingTogether = defineCard(acPrintedCard, {
  keywordValues: { barrage: 1, merge: 4 },
  alternateCost: merge(4),
  abilities: [graft("green", "red")],
});
