import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Strike Down */
export const card: CanonicalCardDefinition = {
  id: "sfd-107-221",
  printings: ["sfd-107-221"],
  behavior: {
    targets: [
      { ...friendly, equipped: true },
      { kind: "unit", relation: "enemy" },
      { kind: "card", tag: "Equipment", attachedToTarget: 0 },
    ],
    effects: [
      {
        type: "damage",
        amount: { might: { target: 0 } },
        to: { target: 1 },
        source: { target: 0 },
      },
      { type: "detach", to: { target: 2 }, unit: { target: 0 } },
    ],
  },
};
