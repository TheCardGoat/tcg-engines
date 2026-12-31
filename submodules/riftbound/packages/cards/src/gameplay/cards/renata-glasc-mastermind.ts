import type { CanonicalCardDefinition } from "../definition.ts";

/** Renata Glasc, Mastermind */
export const card: CanonicalCardDefinition = {
  id: "sfd-088-221",
  printings: ["sfd-088-221", "sfd-088a-221"],
  behavior: {
    effects: [],
    activated: [
      {
        condition: "sourceAtBattlefield",
        cost: { energy: 1, power: 1, domains: ["mind"] },
        effects: [{ type: "draw", amount: 1 }],
      },
      {
        condition: "sourceAtBattlefield",
        cost: { energy: 4, power: 4, domains: ["mind"] },
        exhaust: true,
        effects: [{ type: "points", amount: 1 }],
      },
    ],
  },
};
