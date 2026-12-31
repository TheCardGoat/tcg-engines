import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Against the Odds */
export const card: CanonicalCardDefinition = {
  id: "sfd-001-221",
  printings: ["sfd-001-221"],
  behavior: {
    timing: "reaction",
    targets: [{ ...friendly, battlefield: true }],
    effects: [
      {
        type: "modify",
        to: { target: 0 },
        amount: { count: { kind: "unit", relation: "enemy" }, at: { target: 0 }, multiplier: 2 },
      },
    ],
  },
};
