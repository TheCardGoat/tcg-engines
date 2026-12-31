import type { CanonicalCardDefinition } from "../definition.ts";

/** Irresistible Faefolk */
export const card: CanonicalCardDefinition = {
  id: "unl-112-219",
  printings: ["unl-112-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "move",
        condition: "moveBattlefield",
        optional: true,
        targets: [{ kind: "unit", relation: "enemy" }],
        effects: [{ type: "moveToEventDestination", to: { target: 0 } }],
      },
    ],
  },
};
