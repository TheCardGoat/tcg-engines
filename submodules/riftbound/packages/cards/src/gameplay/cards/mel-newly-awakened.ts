import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Mel, Newly Awakened */
export const card: CanonicalCardDefinition = {
  id: "ven-069-166",
  printings: ["ven-069-166", "ven-069a-166"],
  behavior: {
    effects: [],
    triggers: [{ event: "play", effects: [{ type: "draw", amount: 1 }] }],
    activated: [empowerAbility({ energy: 3, power: 0, domains: [] })],
    empoweredCounterProtection: true,
    empoweredChosenMightReduction: 1,
  },
};
