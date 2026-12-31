import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, target } from "../behaviors-helpers.ts";

/** Vanguard Helm */
export const card: CanonicalCardDefinition = {
  id: "ogn-228-298",
  printings: ["ogn-228-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit", buffed: true },
        targets: [friendly],
        effects: [{ type: "buff", to: target }],
      },
    ],
  },
};
