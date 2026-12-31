import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Prize of Progress */
export const card: CanonicalCardDefinition = {
  id: "sfd-075-221",
  printings: ["sfd-075-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "useAbility",
        scope: "friendly",
        subject: { kind: "gear" },
        effects: [{ type: "modify", to: "self", amount: 1 }],
      },
    ],
  },
};
