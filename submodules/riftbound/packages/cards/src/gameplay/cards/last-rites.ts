import type { CanonicalCardDefinition } from "../definition.ts";
import { equip, equipment } from "../spiritforged-helpers.ts";

/** Last Rites */
export const card: CanonicalCardDefinition = {
  id: "sfd-150-221",
  printings: ["sfd-150-221"],
  behavior: {
    ...equipment("chaos"),
    activated: [{ ...equip("chaos"), cardCosts: [{ type: "recycle", amount: 2 }] }],
    attachment: {
      triggers: [
        {
          event: "conquer",
          additionalEvents: ["hold"],
          optional: true,
          targets: [{ kind: "unit", zone: "trash", owner: "self" }],
          effects: [{ type: "playCard", to: { target: 0 } }],
        },
      ],
    },
  },
};
