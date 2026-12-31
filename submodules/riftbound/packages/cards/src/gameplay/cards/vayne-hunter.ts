import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Vayne, Hunter */
export const card: CanonicalCardDefinition = {
  id: "ogn-035-298",
  printings: ["ogn-035-298", "sfd-223-221", "sfd-223-star-221"],
  behavior: {
    effects: [],
    keywords: { assault: 3 },
    entersReadyIf: "enemyControlsBattlefield",
    triggers: [
      {
        event: "conquer",
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "return", to: "self" }],
      },
    ],
  },
};
