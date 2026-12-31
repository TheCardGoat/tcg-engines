import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/endless-cycle.generated.ts";

export const EndlessCycle = defineCard(acPrintedCard, {
  deckRestrictions: [{ affiliations: ["progenitor", "rogue"] }],
  manifestCost: { kind: "diminish", amount: 4 },
  playCondition: {
    text: "You may only play one Endless Cycle per turn.",
    condition: {
      type: "playedNameThisTurn",
      name: "Endless Cycle",
      comparison: { operator: "eq", value: 0 },
    },
  },
  targetDeclaration: {
    target: { type: "card", zones: ["oblivion"], chosen: true },
    min: 4,
    max: 4,
  },
  effects: [
    {
      type: "shuffleIntoOwnerDecks",
      target: {
        type: "selected",
        zones: ["oblivion"],
        selector: { type: "card", zones: ["oblivion"] },
      },
    },
  ],
});
