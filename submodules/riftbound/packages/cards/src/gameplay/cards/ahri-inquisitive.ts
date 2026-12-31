import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target } from "../behaviors-helpers.ts";

/** Ahri, Inquisitive */
export const card: CanonicalCardDefinition = {
  id: "ogn-119-298",
  printings: ["ogn-119-298", "ogn-119a-298", "sfd-227-221", "sfd-227-star-221", "ven-sp3-006"],
  behavior: {
    effects: [],
    triggers: (["attack", "defend"] as const).map((event) => ({
      event,
      targets: [{ ...unit, relation: "enemy", here: true }],
      effects: [{ type: "modify", amount: -2, minimum: 1, to: target }],
    })),
  },
};
