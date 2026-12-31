import type { CanonicalCardDefinition } from "../definition.ts";

/** Hunker Down */
export const card: CanonicalCardDefinition = {
  id: "rad-034-167",
  printings: ["rad-034-167"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [
      { type: "ready", to: { target: 0 } },
      { type: "forbidMove", to: { target: 0 }, player: "self" },
      { type: "forbidMove", to: { target: 0 }, player: "opponent" },
      { type: "draw", amount: 1 },
    ],
  },
};
