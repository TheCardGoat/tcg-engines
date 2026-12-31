import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly } from "../behaviors-helpers.ts";

/** Mistfall */
export const card: CanonicalCardDefinition = {
  id: "ogn-152-298",
  printings: ["ogn-152-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "buff",
        scope: "friendly",
        subject: { kind: "unit", relation: "friendly" },
        optional: true,
        exhaust: true,
        cost: { energy: 0, power: 1, domains: ["body"] },
        effects: [{ type: "ready", to: "subject" }],
      },
    ],
  },
};
