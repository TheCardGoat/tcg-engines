import type { CanonicalCardDefinition } from "../definition.ts";

/** Jagged Cutlass */
export const card: CanonicalCardDefinition = {
  id: "ven-073-166",
  printings: ["ven-073-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 0, power: 1, domains: ["body"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    attachment: { cannotBeMovedByEnemies: true },
  },
};
