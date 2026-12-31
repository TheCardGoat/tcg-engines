import type { CanonicalCardDefinition } from "../definition.ts";
import type { ActivatedAbility } from "@tcg/riftbound-types";
import { battlefield, target, damage } from "../behaviors-helpers.ts";

/** Udyr, Wildman */
export const card: CanonicalCardDefinition = {
  id: "ogn-157-298",
  printings: ["ogn-157-298"],
  behavior: {
    effects: [],
    activated: (
      [
        { targets: [battlefield], effects: [{ type: "damage", amount: 2, to: target }] },
        { targets: [battlefield], effects: [{ type: "stun", to: target }] },
        { effects: [{ type: "ready", to: "self" }] },
        { effects: [{ type: "keyword", keyword: "ganking", amount: 1, to: "self" }] },
      ] satisfies ActivatedAbility[]
    ).map((ability) => ({
      ...ability,
      oncePerTurn: true,
      cardCosts: [{ type: "spendBuff", amount: 1, self: true }],
    })),
  },
};
