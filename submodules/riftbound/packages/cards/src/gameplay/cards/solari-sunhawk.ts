import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Solari Sunhawk */
export const card: CanonicalCardDefinition = {
  id: "ven-122-166",
  printings: ["ven-122-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 2, power: 0, domains: [] })],
    empoweredBonus: { might: 1, keywords: { deflect: 2 } },
  },
};
