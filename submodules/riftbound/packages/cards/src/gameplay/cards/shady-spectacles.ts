import type { CanonicalCardDefinition } from "../definition.ts";

/** Shady Spectacles */
export const card: CanonicalCardDefinition = {
  id: "ven-137-166",
  printings: ["ven-137-166"],
  behavior: {
    effects: [],
    activated: [
      {
        keyword: "equip",
        cost: { energy: 1, power: 1, domains: ["order"] },
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
    copyHostFromFriendlyUnitOnAttach: true,
  },
};
