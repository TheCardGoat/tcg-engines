import type { CanonicalCardDefinition } from "../definition.ts";

/** Zed, Without a Sound */
export const card: CanonicalCardDefinition = {
  id: "ven-112-166",
  printings: ["ven-112-166", "ven-112a-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        effects: [{ type: "token", cardId: "token:shadow-clone", amount: 1, location: "base" }],
      },
    ],
    activated: [
      {
        timing: "action",
        cost: { energy: 1, power: 1, domains: ["chaos"] },
        targets: [{ kind: "unit", relation: "friendly", name: "Shadow Clone" }],
        effects: [{ type: "exchangeLocations", first: "self", second: { target: 0 } }],
      },
    ],
  },
};
