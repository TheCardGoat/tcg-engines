import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Ribbon Dancer */
export const card: CanonicalCardDefinition = {
  id: "sfd-038-221",
  printings: ["sfd-038-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        targets: [{ ...friendly, other: true }],
        effects: [{ type: "modify", to: { target: 0 }, amount: 1 }],
      },
    ],
  },
};
