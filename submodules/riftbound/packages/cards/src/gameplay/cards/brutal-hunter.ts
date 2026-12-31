import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Brutal Hunter */
export const card: CanonicalCardDefinition = {
  id: "ven-070-166",
  printings: ["ven-070-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 3, power: 0, domains: [] })],
    empoweredBonus: { might: 2, keywords: { ganking: 1 } },
  },
};
