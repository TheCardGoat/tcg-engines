import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/the-trials-chamber.generated.ts";

export const TheTrialsChamber = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: { white: 1 },
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["contender"],
        affiliations: ["harbinger"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "The attacker gets +1/+1 if a Clash card defends.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          zones: ["clash"],
          controller: "any",
          cardTypes: ["clash"],
          defending: true,
        },
        comparison: { operator: "gte", value: 1 },
      },
      statMod: {
        target: { type: "card", attacking: true, controller: "any" },
        attack: 1,
        defense: 1,
      },
    },
    {
      kind: "static",
      text: "Your Clash cards get a Victory effect.",
      grantAbility: {
        target: { type: "card", zones: ["clash"], controller: "friendly", cardTypes: ["clash"] },
        ability: {
          kind: "triggered",
          trigger: { event: "victory" },
          text: "Trigger - Victory: Draw a card if this is your first Victory to resolve this turn.",
          effects: [
            {
              type: "conditional",
              condition: { type: "noVictoryResolvedThisTurn" },
              then: [{ type: "draw", controller: "friendly", amount: 1 }],
            },
          ],
        },
      },
    },
  ],
});
