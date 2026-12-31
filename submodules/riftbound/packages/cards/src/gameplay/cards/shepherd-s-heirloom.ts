import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Shepherd's Heirloom */
export const card: CanonicalCardDefinition = {
  id: "unl-158-219",
  printings: ["unl-158-219"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", effects: [xp()] }],
    activated: [
      {
        keyword: "equip",
        xpCost: 1,
        targets: [{ kind: "unit", relation: "friendly" }],
        effects: [{ type: "attach", to: "self", unit: { target: 0 } }],
      },
    ],
  },
};
