import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Baccai Witherclaw */
export const card: CanonicalCardDefinition = {
  id: "ven-078-166",
  printings: ["ven-078-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 1, power: 2, domains: [] })],
    empoweredBonus: { might: 2 },
    empoweredTriggers: [
      {
        event: "death",
        deathknell: true,
        effects: [{ type: "channel", amount: 2, exhausted: true }],
      },
    ],
  },
};
