import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Ambessa, The Wolf */
export const card: CanonicalCardDefinition = {
  id: "ven-084-166",
  printings: ["ven-084-166", "ven-084a-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 3, power: 1, domains: ["body"] })],
    empoweredBonus: { might: 3 },
    damageImmunity: { all: ["sourceEmpowered", { not: "inCombat" }] },
  },
};
