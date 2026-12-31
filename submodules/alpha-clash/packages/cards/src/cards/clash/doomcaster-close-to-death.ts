import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-close-to-death.generated.ts";

export const DoomcasterCloseToDeath = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Conquer: Gain Close Combat.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clashground"],
          controller: "friendly",
          cardTypes: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: { target: { type: "self" }, keyword: "close-combat" },
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Against a distracted defender gain +2/+2 this clash.",
      trigger: { event: "attackDeclared" },
      condition: { type: "clashTargetDistracted" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 2,
          defense: 2,
          duration: "endOfClash",
        },
      ],
    },
  ],
});
