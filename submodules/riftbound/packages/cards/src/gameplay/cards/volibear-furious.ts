import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger, keywords } from "../behaviors-helpers.ts";

/** Volibear, Furious */
export const card: CanonicalCardDefinition = {
  id: "ogn-041-298",
  printings: ["ogn-041-298", "ogn-041a-298"],
  behavior: {
    ...trigger(
      "attack",
      [{ type: "splitDamage", amount: 5, to: target }],
      [{ ...unit, relation: "enemy", here: true, min: 0, max: { splitDamage: 5 } }],
    ),
    keywords: { deflect: 2 },
  },
};
