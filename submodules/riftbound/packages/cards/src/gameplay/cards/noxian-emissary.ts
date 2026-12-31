import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Noxian Emissary */
export const card: CanonicalCardDefinition = {
  id: "ven-128-166",
  printings: ["ven-128-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 1, power: 1, domains: ["order"] })],
    empoweredTriggers: [
      {
        event: "death",
        deathknell: true,
        effects: [{ type: "token", cardId: "ogn-271-298", amount: 2, location: "base" }],
      },
    ],
  },
};
