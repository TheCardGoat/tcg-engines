import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/syndicate-assailant-marcus.generated.ts";

export const SyndicateAssailantMarcus = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Draw one and give this card to your opponent.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        { type: "takeControl", recipient: "opponent", target: { type: "source" } },
      ],
    },
  ],
});
