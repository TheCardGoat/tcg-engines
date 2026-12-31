import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/winged-assault.generated.ts";

export const WingedAssault = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["harbinger"] }],
  manifestCost: {
    kind: "engage",
    amount: 1,
    target: {
      type: "card",
      zones: ["clashground"],
      controller: "friendly",
      cardTypes: ["clashground"],
      status: "ready",
    },
  },
  effects: [
    {
      type: "bindTarget",
      binding: "chosen",
      target: {
        type: "card",
        zones: ["clash", "contender"],
        cardTypes: ["clash", "contender"],
        controller: "friendly",
        chosen: true,
      },
    },
    {
      type: "conditional",
      condition: { type: "boundCardHasKeyword", binding: "chosen", keyword: "flight" },
      then: [
        {
          type: "modifyStats",
          target: { type: "bound", binding: "chosen" },
          attack: 2,
          defense: 2,
          duration: "endOfTurn",
        },
      ],
      otherwise: [
        {
          type: "modifyStats",
          target: { type: "bound", binding: "chosen" },
          attack: 1,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
    {
      type: "conditional",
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
      then: [{ type: "draw", amount: 1, controller: "friendly" }],
    },
  ],
});
