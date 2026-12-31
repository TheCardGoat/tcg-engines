import type { CanonicalCardDefinition } from "../definition.ts";
import { repeat } from "../spiritforged-helpers.ts";

/** Temptation */
export const card: CanonicalCardDefinition = {
  id: "sfd-129-221",
  printings: ["sfd-129-221"],
  behavior: {
    repeat: repeat(2),
    targets: [{ kind: "unit", relation: "enemy" }],
    effects: [{ type: "move", to: { target: 0 }, choice: 0, restriction: "friendlyOccupied" }],
  },
};
