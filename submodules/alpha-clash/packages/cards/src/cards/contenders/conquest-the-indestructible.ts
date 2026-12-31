import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/conquest-the-indestructible.generated.ts";

export const ConquestTheIndestructible = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Friendly Harbingers gain an optional Victory draw for engaging your Contender.",
      healthThreshold: 30,
      grantAbility: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["harbinger"],
        },
        ability: {
          kind: "triggered",
          trigger: { event: "victory" },
          text: "May engage your Contender to draw.",
          optional: true,
          cost: { kind: "engage", target: { type: "contender", controller: "friendly" } },
          effects: [{ type: "draw", controller: "friendly", amount: 1 }],
        },
      },
    },
    {
      kind: "static",
      text: "Your Conquest Clash cards get +1 attack on your turn.",
      healthThreshold: 30,
      condition: { type: "activeTurn", owner: "friendly" },
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          controller: "friendly",
          characterName: "Conquest",
        },
        attack: 1,
      },
    },
    {
      kind: "activated",
      text: "Once per turn at 10 or below, engage a friendly Clash to engage an opposing Clash.",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 10 },
      },
      phase: "primary",
      oncePerTurn: true,
      cost: {
        kind: "engage",
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          controller: "friendly",
          status: "ready",
          chosen: true,
        },
      },
      effects: [
        {
          type: "engage",
          target: {
            type: "card",
            zones: ["clash"],
            cardTypes: ["clash"],
            controller: "opponent",
            chosen: true,
          },
        },
      ],
    },
  ],
});
