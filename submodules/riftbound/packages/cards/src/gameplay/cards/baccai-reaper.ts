import type { CanonicalCardDefinition } from "../definition.ts";

/** Baccai Reaper */
export const card: CanonicalCardDefinition = {
  id: "ven-009-166",
  printings: ["ven-009-166"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        optional: true,
        cost: { energy: 0, power: 1, domains: ["fury"] },
        effects: [{ type: "keyword", to: "self", keyword: "assault", amount: 2 }],
      },
    ],
  },
};
