import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/avenging-guy-taking-his-shot.generated.ts";

// Rule 405.2 permits at most one Clashground in play.
const groundCost = {
  type: "count",
  target: { type: "card", cardTypes: ["clashground"], zones: ["clashground"] },
  initialCost: true,
} as const;

export const AvengingGuyTakingHisShot = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Add the current Clashground's initial resource cost to both stats.",
      statMod: { target: { type: "self" }, attack: groundCost, defense: groundCost },
    },
    {
      kind: "static",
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
      text: "With a friendly Clashground gain Interception.",
      grantKeyword: { target: { type: "self" }, keyword: "interception" },
    },
  ],
});
