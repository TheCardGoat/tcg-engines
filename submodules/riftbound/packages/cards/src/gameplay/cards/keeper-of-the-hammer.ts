import type { CanonicalCardDefinition } from "../definition.ts";
import { xp } from "../unleashed-helpers.ts";

/** Keeper of the Hammer */
export const card: CanonicalCardDefinition = {
  id: "unl-203-219",
  printings: ["unl-203-219", "unl-237-219", "unl-237-star-219"],
  behavior: {
    effects: [],
    triggers: [{ event: "hold", scope: "friendly", effects: [xp()] }],
    activated: [{ xpCost: 3, exhaust: true, effects: [{ type: "draw", amount: 1 }] }],
  },
};
