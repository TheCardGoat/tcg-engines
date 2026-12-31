import type { CanonicalCardDefinition } from "../definition.ts";

/** Insightful Investigator */
export const card: CanonicalCardDefinition = {
  id: "unl-135-219",
  printings: ["unl-135-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          { type: "revealHand", player: "opponent" },
          {
            type: "payCost",
            cost: { energy: 0, power: 0, domains: [] },
            xpCost: 2,
            effects: [
              {
                type: "selectCards",
                key: "investigated",
                from: { hand: "opponent" },
                public: true,
                max: 1,
              },
              { type: "discardCards", to: { selected: "investigated" } },
              {
                type: "draw",
                amount: { selectedCount: { key: "investigated" } },
                player: "opponent",
              },
            ],
          },
        ],
      },
    ],
  },
};
