import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target } from "../behaviors-helpers.ts";

/** Bounty Hunter */
export const card: CanonicalCardDefinition = {
  id: "ogn-267-298",
  printings: ["ogn-267-298", "ogn-309-298", "ogn-309-star-298"],
  behavior: {
    effects: [],
    activated: [
      {
        exhaust: true,
        targets: [unit],
        effects: [{ type: "keyword", keyword: "ganking", amount: 1, to: target }],
      },
    ],
  },
};
