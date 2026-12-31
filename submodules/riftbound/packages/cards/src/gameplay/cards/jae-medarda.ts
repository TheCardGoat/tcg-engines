import type { CanonicalCardDefinition } from "../definition.ts";

/** Jae Medarda */
export const card: CanonicalCardDefinition = {
  id: "sfd-142-221",
  printings: ["sfd-142-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "target",
        byController: true,
        cause: "spell",
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
