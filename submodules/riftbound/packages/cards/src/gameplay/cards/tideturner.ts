import type { CanonicalCardDefinition } from "../definition.ts";
import { target } from "../behaviors-helpers.ts";

/** Tideturner */
export const card: CanonicalCardDefinition = {
  id: "ogn-199-298",
  printings: ["ogn-199-298"],
  // Core Rules 383.3.a and 811.1.d.3 give the corrected other-location restriction.
  behavior: {
    effects: [],
    keywords: { hidden: 1 },
    triggers: [
      {
        event: "play",
        optional: true,
        targets: [{ kind: "unit", relation: "self", elsewhere: true }],
        effects: [{ type: "exchangeLocations", first: "self", second: target }],
      },
    ],
  },
};
