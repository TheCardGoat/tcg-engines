import type { CanonicalCardDefinition } from "../definition.ts";

/** Ruined Rex */
export const card: CanonicalCardDefinition = {
  id: "unl-067-219",
  printings: ["unl-067-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        deathknell: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "damage", amount: 4, to: { target: 0 } }],
      },
    ],
  },
};
