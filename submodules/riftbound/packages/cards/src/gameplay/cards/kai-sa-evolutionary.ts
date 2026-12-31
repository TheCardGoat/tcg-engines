import type { CanonicalCardDefinition } from "../definition.ts";
import { target, spell, keywords } from "../behaviors-helpers.ts";

/** Kai'Sa, Evolutionary */
export const card: CanonicalCardDefinition = {
  id: "ogn-112-298",
  printings: ["ogn-112-298", "ogn-112a-298"],
  behavior: {
    effects: [],
    keywords: { ganking: 1 },
    triggers: [
      {
        event: "conquer",
        optional: true,
        targets: [{ kind: "spell", zone: "trash", owner: "self", maxEnergy: { pointsOffset: -1 } }],
        effects: [{ type: "playCard", to: target, ignoreCost: "energy", recycleAfter: true }],
      },
    ],
  },
};
