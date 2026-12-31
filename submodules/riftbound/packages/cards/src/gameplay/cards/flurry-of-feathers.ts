import type { CanonicalCardDefinition } from "../definition.ts";

/** Flurry of Feathers */
export const card: CanonicalCardDefinition = {
  id: "unl-044-219",
  printings: ["unl-044-219"],
  behavior: {
    timing: "reaction",
    effects: [],
    modes: [
      {
        label: "Counter a spell",
        targets: [{ kind: "spell" }],
        effects: [{ type: "counter", to: { target: 0 } }],
      },
      {
        label: "Play four Birds",
        effects: [{ type: "token", cardId: "unl-t02", amount: 4, location: "choose" }],
      },
    ],
  },
};
