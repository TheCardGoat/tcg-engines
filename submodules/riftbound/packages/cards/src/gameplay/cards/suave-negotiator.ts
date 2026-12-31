import type { CanonicalCardDefinition } from "../definition.ts";

/** Suave Negotiator */
export const card: CanonicalCardDefinition = {
  id: "rad-099-167",
  printings: ["rad-099-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "player", relation: "enemy" }],
        effects: [
          { type: "draw", amount: 1 },
          { type: "draw", amount: 1, player: { target: 0 } },
        ],
      },
    ],
  },
};
