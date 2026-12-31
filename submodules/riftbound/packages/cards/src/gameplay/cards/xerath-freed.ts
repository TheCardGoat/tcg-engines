import type { CanonicalCardDefinition } from "../definition.ts";

/** Xerath, Freed */
export const card: CanonicalCardDefinition = {
  id: "unl-026-219",
  printings: ["unl-026-219"],
  behavior: {
    effects: [],
    activated: [
      {
        condition: "sourceAtBattlefield",
        exhaust: true,
        cost: { energy: 0, power: 1, domains: ["fury"] },
        targets: [{ kind: "unit" }],
        effects: [{ type: "damage", amount: 3, to: { target: 0 } }],
      },
    ],
  },
};
