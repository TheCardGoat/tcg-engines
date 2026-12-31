import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, gold } from "../spiritforged-helpers.ts";

/** Battle Mistress */
export const card: CanonicalCardDefinition = {
  id: "sfd-203-221",
  printings: ["sfd-203-221", "sfd-250-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "recycle",
        scope: "friendly",
        subject: { kind: "rune" },
        optional: true,
        exhaust: true,
        effects: [gold()],
      },
      {
        event: "death",
        scope: "enemy",
        subject: { kind: "unit" },
        oncePerEvent: true,
        effects: [{ type: "ready", to: "self" }],
      },
    ],
  },
};
