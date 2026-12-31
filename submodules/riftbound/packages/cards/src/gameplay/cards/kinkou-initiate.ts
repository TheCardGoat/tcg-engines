import type { CanonicalCardDefinition } from "../definition.ts";

/** Kinkou Initiate */
export const card: CanonicalCardDefinition = {
  id: "unl-097-219",
  printings: ["unl-097-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [
          {
            type: "if",
            condition: { controlledTotalMight: { minimum: 5, other: true } },
            effects: [{ type: "draw", amount: 1 }],
          },
        ],
      },
    ],
  },
};
