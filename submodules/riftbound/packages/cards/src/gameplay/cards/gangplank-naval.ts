import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Gangplank, Naval */
export const card: CanonicalCardDefinition = {
  id: "ven-086-166",
  printings: ["ven-086-166", "ven-181-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 0, power: 2, domains: ["body"] })],
    empoweredChosenHarmMightBonus: 3,
  },
};
