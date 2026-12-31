import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Aurok General */
export const card: CanonicalCardDefinition = {
  id: "ven-130-166",
  printings: ["ven-130-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 3, power: 1, domains: ["order"] })],
    unitAura: { empowered: true, conditionalMight: [{ condition: "sourceEmpowered", amount: 2 }] },
  },
};
