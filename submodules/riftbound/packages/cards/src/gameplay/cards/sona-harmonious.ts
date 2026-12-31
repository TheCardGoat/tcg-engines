import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target } from "../behaviors-helpers.ts";

/** Sona, Harmonious */
export const card: CanonicalCardDefinition = {
  id: "ogn-073-298",
  printings: ["ogn-073-298", "ven-sp2-006"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "end",
        condition: "sourceAtBattlefield",
        targets: [{ kind: "rune", relation: "friendly", min: 0, max: 4 }],
        effects: [{ type: "ready", to: target }],
      },
    ],
  },
};
