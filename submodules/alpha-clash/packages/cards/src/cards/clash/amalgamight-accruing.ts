import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-accruing.generated.ts";
import { graft } from "../../authoring/synthoria.ts";
export const AmalgamightAccruing = defineCard(acPrintedCard, {
  keywords: ["superspeed"],
  abilities: [graft("blue", "blue")],
});
