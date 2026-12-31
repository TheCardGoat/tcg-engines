import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/amalgamight-revengeful.generated.ts";
import { graft } from "../../authoring/synthoria.ts";
export const AmalgamightRevengeful = defineCard(acPrintedCard, {
  abilities: [
    graft("blue", "white"),
    {
      kind: "static",
      text: "The attached card loses all abilities and effects.",
      suppressHost: true,
    },
  ],
});
