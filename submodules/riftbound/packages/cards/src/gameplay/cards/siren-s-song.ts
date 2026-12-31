import type { CanonicalCardDefinition } from "../definition.ts";

/** Siren's Song */
export const card: CanonicalCardDefinition = {
  id: "rad-098-167",
  printings: ["rad-098-167"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit", relation: "enemy", movedThisTurn: true }],
    effects: [{ type: "move", to: { target: 0 }, choice: 0 }],
  },
};
