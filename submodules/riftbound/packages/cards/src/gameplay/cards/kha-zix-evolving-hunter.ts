import type { CanonicalCardDefinition } from "../definition.ts";
import { hunt } from "../unleashed-helpers.ts";

/** Kha'Zix, Evolving Hunter */
export const card: CanonicalCardDefinition = {
  id: "unl-119-219",
  printings: ["unl-119-219", "unl-119a-219", "ven-180-166"],
  behavior: {
    ...hunt(),
    triggers: [
      {
        event: "attack",
        optional: true,
        xpCost: 3,
        targets: [{ kind: "unit", relation: "enemy", here: true }],
        effects: [{ type: "damage", amount: { might: "self" }, to: { target: 0 } }],
      },
    ],
  },
};
