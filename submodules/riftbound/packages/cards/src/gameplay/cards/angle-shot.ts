import type { CanonicalCardDefinition } from "../definition.ts";
import { attach } from "../spiritforged-helpers.ts";

/** Angle Shot */
export const card: CanonicalCardDefinition = {
  id: "sfd-011-221",
  printings: ["sfd-011-221"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }, { kind: "gear", tag: "Equipment" }],
    targetGroups: [{ targets: [0, 1], sameController: true }],
    effects: [
      {
        type: "choose",
        options: [
          {
            label: "Attach",
            effects: [{ type: "attach", to: { target: 1 }, unit: { target: 0 } }],
          },
          {
            label: "Detach",
            effects: [{ type: "detach", to: { target: 1 }, unit: { target: 0 } }],
          },
        ],
      },
      { type: "draw", amount: 1 },
    ],
  },
};
