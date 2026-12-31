import type { CanonicalCardDefinition } from "../definition.ts";

/** Covert Informant */
export const card: CanonicalCardDefinition = {
  id: "ven-057-166",
  printings: ["ven-057-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cost: { energy: 3, power: 0, domains: [] },
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    empoweredTriggers: [{ event: "move", effects: [{ type: "draw", amount: 1 }] }],
  },
};
