import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** Riposte */
export const card: CanonicalCardDefinition = {
  id: "sfd-206-221",
  printings: ["sfd-206-221"],
  behavior: {
    timing: "reaction",
    targets: [friendly, { kind: "spell" }],
    effects: [
      { type: "remember", key: "countered", from: { target: 1 } },
      { type: "counter", to: { target: 1 } },
      { type: "modify", to: { target: 0 }, amount: { remembered: "countered", stat: "energy" } },
    ],
  },
};
