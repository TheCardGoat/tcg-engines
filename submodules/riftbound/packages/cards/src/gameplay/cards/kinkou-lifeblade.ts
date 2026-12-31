import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Kinkou Lifeblade */
export const card: CanonicalCardDefinition = {
  id: "ven-093-166",
  printings: ["ven-093-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 2, power: 0, domains: [] })],
    empoweredBonus: { might: 1, keywords: { ganking: 1 } },
  },
};
