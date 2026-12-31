import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Legion Marauder */
export const card: CanonicalCardDefinition = {
  id: "ven-074-166",
  printings: ["ven-074-166"],
  behavior: {
    effects: [],
    activated: [
      empowerAbility({ energy: 1, power: 0, domains: [] }),
      empowerAbility({ energy: 0, power: 1, domains: ["body"] }),
    ],
    empoweredBonus: { might: 1 },
  },
};
