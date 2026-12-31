import type { CanonicalCardDefinition } from "../definition.ts";

/** Prodigal Explorer */
export const card: CanonicalCardDefinition = {
  id: "sfd-199-221",
  printings: ["sfd-199-221", "sfd-248-221"],
  behavior: {
    effects: [],
    activated: [
      {
        timing: "reaction",
        exhaust: true,
        condition: "chosenEnemyTwice",
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
