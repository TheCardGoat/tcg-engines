import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-trying.generated.ts";

export const AvengingGuyTrying = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: acPrintedCard.text,
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
          attack: 3,
          defense: 3,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
