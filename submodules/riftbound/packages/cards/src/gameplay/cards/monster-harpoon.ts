import type { CanonicalCardDefinition } from "../definition.ts";

/** Monster Harpoon */
export const card: CanonicalCardDefinition = {
  id: "unl-014-219",
  printings: ["unl-014-219"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", battlefield: true }],
    effects: [
      {
        type: "if",
        condition: "hiddenAtBattlefield",
        effects: [{ type: "damage", to: { target: 0 }, amount: 4 }],
        otherwise: [{ type: "damage", to: { target: 0 }, amount: 2 }],
      },
    ],
  },
};
