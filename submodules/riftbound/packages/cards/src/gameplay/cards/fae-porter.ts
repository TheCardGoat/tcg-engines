import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Fae Porter */
export const card: CanonicalCardDefinition = {
  id: "sfd-125-221",
  printings: ["sfd-125-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        optional: true,
        cost: { energy: 0, power: 1, domains: ["chaos"] },
        targets: [friendly],
        effects: [{ type: "moveToEventDestination", to: { target: 0 } }],
      },
    ],
  },
};
