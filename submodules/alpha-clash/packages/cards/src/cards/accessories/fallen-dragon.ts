import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/fallen-dragon.generated.ts";
const discount = {
  kind: "activated",
  text: "Counter - Attack / Play: Engage to reduce the next Trap activation by R.",
  cost: { kind: "engage", target: { type: "self" } },
  effects: [
    {
      type: "nextCostReduction",
      controller: "friendly",
      scope: "trapActivation",
      amount: 1,
      color: "red",
    },
  ],
} as const;
export const FallenDragon = defineCard(acPrintedCard, {
  selfCostReduction: {
    pips: { red: 1 },
    condition: {
      type: "cardCount",
      target: {
        type: "card",
        zones: ["clash", "contender", "clashground", "accessory"],
        controller: "friendly",
        affiliations: ["dragon"],
      },
      comparison: { operator: "gte", value: 1 },
    },
  },
  abilities: [
    {
      kind: "static",
      text: "Dragons count as one cost higher for Wrath.",
      wrathDragonCostBonus: 1,
    },
    { ...discount, counter: "attack" },
    { ...discount, counter: "play" },
  ],
});
