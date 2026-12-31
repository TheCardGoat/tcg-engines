import type { CanonicalCardDefinition } from "../definition.ts";
import { target } from "../behaviors-helpers.ts";

/** Adaptatron */
export const card: CanonicalCardDefinition = {
  id: "ogn-056-298",
  printings: ["ogn-056-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        optional: true,
        targets: [{ kind: "gear" }],
        effects: [{ type: "kill", to: target, ifKilled: [{ type: "buff", to: "self" }] }],
      },
    ],
  },
};
