import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/exhausting-efforts.generated.ts";

const target = { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true } as const;
export const ExhaustingEfforts = defineCard(acPrintedCard, {
  effects: [
    {
      type: "grantAbility",
      target,
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        trigger: { event: "attackDeclared" },
        condition: { type: "isAttacker" },
        text: "Attack. Exhaust this card. Deal defense as clash damage.",
        effects: [
          { type: "exhaust", target: { type: "source" } },
          { type: "useDefenseForClashDamage", target: { type: "source" }, attacking: true },
        ],
      },
    },
    {
      type: "conditional",
      condition: { type: "finalThresholdActive" },
      then: [
        { type: "modifyStats", target, attack: 0, defense: 2, duration: "endOfTurn" },
        { type: "gainKeyword", target, keyword: "breakthrough", duration: "endOfTurn" },
      ],
    },
  ],
});
