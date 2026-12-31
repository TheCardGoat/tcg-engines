import type { CanonicalCardDefinition } from "../definition.ts";

/** Black Market */
export const card: CanonicalCardDefinition = {
  id: "rad-158-167",
  printings: ["rad-158-167"],
  behavior: {
    effects: [],
    activated: [
      {
        battlefieldAccess: "anyPlayer",
        condition: "yourTurn",
        oncePerTurn: true,
        cost: { energy: 0, power: 2, domains: [] },
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
