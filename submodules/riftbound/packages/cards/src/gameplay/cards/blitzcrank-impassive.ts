import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, keywords } from "../behaviors-helpers.ts";

/** Blitzcrank, Impassive */
export const card: CanonicalCardDefinition = {
  id: "ogn-067-298",
  printings: ["ogn-067-298"],
  behavior: {
    effects: [],
    keywords: { tank: 1 },
    triggers: [
      {
        event: "play",
        condition: "sourceAtBattlefield",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "moveToLocation", to: target, of: "self" }],
      },
      { event: "hold", effects: [{ type: "return", to: "self" }] },
    ],
  },
};
