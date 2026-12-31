import type { CanonicalCardDefinition } from "../definition.ts";

/** Atakhan */
export const card: CanonicalCardDefinition = {
  id: "unl-170-219",
  printings: ["unl-170-219"],
  behavior: {
    effects: [],
    keywords: { ganking: 1 },
    cardCosts: [
      {
        type: "kill",
        amount: 1,
        kinds: ["unit"],
        optional: true,
        discount: { energy: "printed", power: "printed" },
      },
    ],
    triggers: [
      {
        event: "attack",
        effects: [
          {
            type: "selectCards",
            key: "defenderUnit",
            player: "opponent",
            from: { board: { kind: "unit", relation: "friendly", here: true } },
            max: 1,
          },
          { type: "kill", player: "opponent", to: { selected: "defenderUnit" } },
        ],
      },
    ],
  },
};
