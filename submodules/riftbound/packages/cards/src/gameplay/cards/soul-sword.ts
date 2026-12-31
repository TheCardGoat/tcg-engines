import type { CanonicalCardDefinition } from "../definition.ts";

/** Soul Sword */
export const card: CanonicalCardDefinition = {
  id: "unl-039-219",
  printings: ["unl-039-219"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 0, power: 1, domains: ["calm"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: {
      keywords: { level: 1 },
      conditionalMight: [{ condition: { minimumXp: 3 }, amount: 1 }],
    },
  },
};
