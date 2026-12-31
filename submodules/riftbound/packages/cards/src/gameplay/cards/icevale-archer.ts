import type { CanonicalCardDefinition } from "../definition.ts";

/** Icevale Archer */
export const card: CanonicalCardDefinition = {
  id: "unl-065-219",
  printings: ["unl-065-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        targets: [{ kind: "unit", here: true }],
        effects: [{ type: "modify", to: { target: 0 }, amount: -1 }],
      },
    ],
  },
};
