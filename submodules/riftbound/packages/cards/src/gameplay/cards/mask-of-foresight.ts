import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../behaviors-helpers.ts";

/** Mask of Foresight */
export const card: CanonicalCardDefinition = {
  id: "ogn-060-298",
  printings: ["ogn-060-298"],
  behavior: {
    effects: [],
    triggers: (["attack", "defend"] as const).map((event) => ({
      event,
      scope: "friendly",
      condition: "alone",
      effects: [{ type: "modify", amount: 1, to: "subject" }],
    })),
  },
};
