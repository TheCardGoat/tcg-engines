import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, attach } from "../spiritforged-helpers.ts";

/** Relentless Pursuit */
export const card: CanonicalCardDefinition = {
  id: "sfd-184-221",
  printings: ["sfd-184-221"],
  behavior: {
    timing: "action",
    targets: [friendly, { kind: "card", tag: "Equipment", relation: "friendly", min: 0 }],
    targetGroups: [{ targets: [0, 1], sameController: true }],
    effects: [
      { type: "move", to: { target: 0 }, choice: 0 },
      {
        type: "choose",
        options: [
          {
            label: "Attach the chosen Equipment",
            effects: [{ type: "attach", to: { target: 1 }, unit: { target: 0 } }],
          },
          { label: "Skip attaching", effects: [] },
        ],
      },
      {
        type: "grantTrigger",
        to: { target: 0 },
        trigger: {
          event: "conquer",
          optional: true,
          effects: [{ type: "moveToBase", to: "self" }],
        },
      },
    ],
  },
};
