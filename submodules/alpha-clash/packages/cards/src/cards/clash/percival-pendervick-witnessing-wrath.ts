import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/percival-pendervick-witnessing-wrath.generated.ts";
import { enemyAccessories } from "../../authoring/nexus.ts";
export const PercivalPendervickWitnessingWrath = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  selfCostReduction: {
    pips: { green: 1 },
    condition: {
      type: "cardCount",
      target: enemyAccessories,
      comparison: { operator: "gte", value: 2 },
    },
  },
  abilities: [
    {
      kind: "triggered",
      text: "The first time each turn you resolve a Wrath effect, draw a card.",
      trigger: { event: "firstWrathResolved" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
  ],
});
