import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Soulgorger */
export const card: CanonicalCardDefinition = {
  id: "ogn-196-298",
  printings: ["ogn-196-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ ...friendly, zone: "trash" }],
        effects: [{ type: "playCard", to: target, ignoreCost: "energy" }],
      },
    ],
  },
};
