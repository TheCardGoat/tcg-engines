import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Voidreaver */
export const card: CanonicalCardDefinition = {
  id: "unl-201-219",
  printings: ["unl-201-219", "unl-236-219", "unl-236-star-219"],
  behavior: {
    effects: [],
    triggers: [{ event: "winCombat", scope: "friendly", effects: [xp()] }],
    activated: [
      {
        xpCost: 1,
        exhaust: true,
        targets: [{ kind: "unit" }],
        effects: [{ type: "buff", to: { target: 0 } }],
      },
      {
        xpCost: 2,
        exhaust: true,
        targets: [{ kind: "unit", relation: "friendly", exhausted: true, battlefield: true }],
        effects: [{ type: "moveToBase", to: { target: 0 } }],
      },
    ],
  },
};
