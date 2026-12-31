import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Spectral Matron */
export const card: CanonicalCardDefinition = {
  id: "ogn-226-298",
  printings: ["ogn-226-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ ...friendly, zone: "trash", maxEnergy: 3, maxPower: 1 }],
        effects: [{ type: "playCard", to: target, ignoreCost: "base" }],
      },
    ],
  },
};
