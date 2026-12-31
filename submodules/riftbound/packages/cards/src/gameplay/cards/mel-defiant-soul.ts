import type { CanonicalCardDefinition } from "../definition.ts";

/** Mel, Defiant Soul */
export const card: CanonicalCardDefinition = {
  id: "ven-110-166",
  printings: ["ven-110-166", "ven-110a-166", "ven-188-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "empower",
        cardCosts: [{ type: "discard", amount: 1, kinds: ["spell"] }],
        effects: [{ type: "empower", to: "self" }],
      },
    ],
    triggers: [
      {
        event: "empower",
        targets: [{ kind: "unit", relation: "enemy", battlefield: true, maxMight: 3 }],
        effects: [{ type: "banish", to: { target: 0 } }],
      },
    ],
  },
};
