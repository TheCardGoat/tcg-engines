import type { CanonicalCardDefinition } from "../definition.ts";

/** Akali, Brash */
export const card: CanonicalCardDefinition = {
  id: "rad-015-167",
  printings: ["rad-015-167", "rad-sp2-005"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "firstMove",
        effects: [{ type: "add", energy: 1, power: "universal" }],
      },
      {
        event: "move",
        condition: "secondMove",
        effects: [
          { type: "banishTop", amount: 1, remember: "akaliTop", playableUntilNextEnding: true },
        ],
      },
    ],
  },
};
