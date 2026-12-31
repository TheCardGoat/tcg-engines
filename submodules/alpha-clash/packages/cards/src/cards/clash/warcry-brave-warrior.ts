import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/warcry-brave-warrior.generated.ts";

export const WarcryBraveWarrior = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: acPrintedCard.text,
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "removeExhaust",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            exhausted: true,
            chosen: true,
          },
        },
      ],
    },
  ],
});
