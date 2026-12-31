import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Rocket Barrage */
export const card: CanonicalCardDefinition = {
  id: "sfd-077-221",
  printings: ["sfd-077-221"],
  behavior: {
    repeat: repeat(4, 1, ["mind"]),
    effects: [],
    modes: [
      {
        label: "Deal 4 to a unit in a base",
        targets: [{ kind: "unit", base: true }],
        effects: [{ type: "damage", amount: 4, to: { target: 0 } }],
      },
      {
        label: "Kill a gear",
        targets: [{ kind: "gear" }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
