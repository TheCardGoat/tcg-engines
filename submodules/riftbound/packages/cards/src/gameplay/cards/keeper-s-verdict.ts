import type { CanonicalCardDefinition } from "../definition.ts";

/** Keeper's Verdict */
export const card: CanonicalCardDefinition = {
  id: "unl-204-219",
  printings: ["unl-204-219"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", relation: "enemy", battlefield: true }],
    effects: [
      { type: "remember", key: "verdict", from: { target: 0 } },
      {
        type: "choose",
        player: { remembered: "verdict", who: "owner" },
        options: [
          {
            label: "Top of Main Deck",
            effects: [{ type: "putOnDeck", to: { target: 0 }, position: "top" }],
          },
          {
            label: "Bottom of Main Deck",
            effects: [{ type: "putOnDeck", to: { target: 0 }, position: "bottom" }],
          },
        ],
      },
    ],
  },
};
