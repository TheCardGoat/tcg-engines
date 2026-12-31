import type { CanonicalCardDefinition } from "../definition.ts";
import { empowerAbility } from "../vendetta-helpers.ts";

/** Tail-Cloaked Matriarch */
export const card: CanonicalCardDefinition = {
  id: "ven-104-166",
  printings: ["ven-104-166"],
  behavior: {
    effects: [],
    activated: [empowerAbility({ energy: 2, power: 1, domains: ["chaos"] })],
    triggers: [
      {
        event: "empower",
        optional: true,
        targets: [{ kind: "unit", zone: "trash", owner: "self", maxEnergy: 3, maxPower: 1 }],
        effects: [{ type: "playCard", to: { target: 0 }, ignoreCost: "base", location: "base" }],
      },
    ],
  },
};
