import type { CanonicalCardDefinition } from "../definition.ts";

/** Disposal Order */
export const card: CanonicalCardDefinition = {
  id: "unl-103-219",
  printings: ["unl-103-219"],
  behavior: {
    timing: "reaction",
    effects: [],
    modes: [
      {
        label: "Recycle up to 3 cards from opponents' trashes",
        targets: [{ kind: "card", zone: "trash", owner: "opponent", min: 0, max: 3 }],
        effects: [{ type: "recycleCards", to: { target: 0 }, player: "opponent" }],
      },
      { label: "Draw 1", effects: [{ type: "draw", amount: 1 }] },
    ],
  },
};
