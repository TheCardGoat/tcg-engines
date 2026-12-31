import type { CanonicalCardDefinition } from "../definition.ts";

/** Ekko, Revolutionary */
export const card: CanonicalCardDefinition = {
  id: "rad-021-167",
  printings: ["rad-021-167", "rad-021a-167", "rad-177-167"],
  behavior: {
    effects: [],
    entersReady: true,
    keywords: { assault: 1 },
    activated: [
      {
        timing: "action",
        cost: { energy: 1, power: 1, domains: ["fury"] },
        cardCosts: [{ type: "discard", amount: 1 }],
        effects: [
          { type: "playCard", to: "self", banishFirst: true, ignoreCost: "base", location: "base" },
        ],
      },
    ],
  },
};
