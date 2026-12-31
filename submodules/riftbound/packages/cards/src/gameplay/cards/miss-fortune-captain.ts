import type { CanonicalCardDefinition } from "../definition.ts";
import { target, keywords } from "../behaviors-helpers.ts";

/** Miss Fortune, Captain */
export const card: CanonicalCardDefinition = {
  id: "ogn-162-298",
  printings: ["ogn-162-298", "ogn-162a-298"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1, ganking: 1 },
    triggers: [
      {
        event: "move",
        condition: "firstMove",
        optional: true,
        targets: [{ kind: "permanent", exhausted: true, other: true }],
        effects: [{ type: "ready", to: target }],
      },
    ],
  },
};
