import type { CanonicalCardDefinition } from "../definition.ts";

/** Rally for War */
export const card: CanonicalCardDefinition = {
  id: "rad-007-167",
  printings: ["rad-007-167"],
  behavior: {
    targets: [{ kind: "battlefield", relation: "enemy", occupiedBy: "enemy" }],
    effects: [
      { type: "token", cardId: "ven-t04", amount: 3, location: "here", battlefieldTarget: 0 },
    ],
  },
};
