import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/synthorian-value.generated.ts";
const synthorians = {
  type: "card",
  zones: ["clash"],
  controller: "friendly",
  cardTypes: ["clash"],
  exactNames: ["Synthorian"],
  tokenOnly: true,
} as const;
const recover = {
  type: "card",
  zones: ["oblivion"],
  controller: "friendly",
  cardTypes: ["clash"],
  planets: ["Synthoria"],
  costComparedToX: "lte",
} as const;
export const SynthorianValue = defineCard(acPrintedCard, {
  targetDeclaration: { target: synthorians, countX: true, finalTarget: recover },
  effects: [
    { type: "defeat", target: { type: "selected", selector: synthorians } },
    { type: "gainHealth", controller: "friendly", amount: "x" },
    {
      type: "tutor",
      target: { type: "selected", selector: recover },
      controller: "friendly",
      destination: "clash",
      afterEntering: [
        {
          type: "gainKeyword",
          target: { type: "selected", zones: ["clash"] },
          keyword: "interception",
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
