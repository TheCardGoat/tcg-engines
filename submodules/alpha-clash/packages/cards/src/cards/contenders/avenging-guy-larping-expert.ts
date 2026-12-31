import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/avenging-guy-larping-expert.generated.ts";

export const AvengingGuyLarpingExpert = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "activated",
      text: "Engage to Distract a ready opponent. With a friendly Clashground it gets -2 attack this turn.",
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "bindTarget",
          binding: "distracted",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            status: "ready",
            chosen: true,
          },
        },
        { type: "distract", target: { type: "bound", binding: "distracted" } },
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
          then: [
            {
              type: "modifyStats",
              target: { type: "bound", binding: "distracted" },
              attack: -2,
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      healthThreshold: 15,
      text: "While armed, give friendly non-token Clash cards +1 attack.",
      condition: { type: "contenderHasAttachedWeapon", controller: "friendly" },
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          nonToken: true,
        },
        attack: 1,
      },
    },
  ],
});
