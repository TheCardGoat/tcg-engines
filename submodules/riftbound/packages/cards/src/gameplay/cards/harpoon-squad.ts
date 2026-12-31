import type { CanonicalCardDefinition } from "../definition.ts";

/** Harpoon Squad */
export const card: CanonicalCardDefinition = {
  id: "sfd-137-221",
  printings: ["sfd-137-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        moveFromBattlefield: true,
        effects: [{ type: "modify", to: "self", amount: 2 }],
      },
    ],
  },
};
