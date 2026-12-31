import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly } from "../behaviors-helpers.ts";

/** Viktor, Leader */
export const card: CanonicalCardDefinition = {
  id: "ogn-246-298",
  printings: ["ogn-246-298", "ogn-246a-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit", other: true, notTag: "Recruit" },
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 1, location: "base" }],
      },
    ],
  },
};
