import type { CanonicalCardDefinition } from "../definition.ts";

/** Sett, Brawler */
export const card: CanonicalCardDefinition = {
  id: "ogn-164-298",
  printings: ["ogn-164-298", "ogn-164a-298", "sfd-232-221", "sfd-232-star-221", "ven-sp4-006"],
  behavior: {
    effects: [],
    triggers: [
      { event: "play", effects: [{ type: "buff", to: "self" }] },
      { event: "conquer", effects: [{ type: "buff", to: "self" }] },
    ],
    activated: [
      {
        cardCosts: [{ type: "spendBuff", amount: 1, self: true }],
        effects: [{ type: "modify", amount: 4, to: "self" }],
      },
    ],
  },
};
