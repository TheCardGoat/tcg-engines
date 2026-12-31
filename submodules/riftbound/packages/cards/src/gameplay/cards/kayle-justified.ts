import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Kayle, Justified */
export const card: CanonicalCardDefinition = {
  id: "ven-134-166",
  printings: ["ven-134-166", "ven-185-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 3, power: 0, domains: [] })],
    maximumEmpowerments: 3,
    mightPerEmpowerment: 2,
    empowermentKeywords: { minimum: 3, keywords: { deflect: 3, ganking: 1 } },
  },
};
