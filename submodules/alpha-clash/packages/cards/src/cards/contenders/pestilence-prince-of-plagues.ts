import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/pestilence-prince-of-plagues.generated.ts";

export const PestilencePrinceOfPlagues = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When an opposing Clash is defeated in a Primary Phase, may engage to draw.",
      trigger: { event: "defeated" },
      observer: { controller: "opponent", cardTypes: ["clash"] },
      healthThreshold: 20,
      condition: { type: "activePhase", name: "primary" },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: "At 12 or below, discard one or more for -X/-X including one extra.",
      phase: "primary",
      oncePerTurn: true,
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 12 },
      },
      discardCost: { min: 1, xBonus: 1 },
      effects: [
        {
          type: "modifyStats",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
          attack: { type: "declaredX", times: -1 },
          defense: { type: "declaredX", times: -1 },
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
