import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Recurve Bow */
export const card: CanonicalCardDefinition = {
  id: "sfd-016-221",
  printings: ["sfd-016-221"],
  behavior: {
    ...equipment("fury"),
    attachment: {
      triggers: [
        {
          event: "attack",
          targets: [{ kind: "unit", relation: "enemy", here: true }],
          effects: [{ type: "damage", amount: 2, to: { target: 0 } }],
        },
        {
          event: "defend",
          targets: [{ kind: "unit", relation: "enemy", here: true }],
          effects: [{ type: "damage", amount: 2, to: { target: 0 } }],
        },
      ],
    },
  },
};
