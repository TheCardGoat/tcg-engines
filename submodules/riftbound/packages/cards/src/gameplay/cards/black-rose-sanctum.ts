import type { CanonicalCardDefinition } from "../definition.ts";

/** Black Rose Sanctum */
export const card: CanonicalCardDefinition = {
  id: "rad-159-167",
  printings: ["rad-159-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        battlefieldController: "eventPlayer",
        eventHere: true,
        firstNonTokenUnitDeathHere: true,
        subject: { kind: "unit", token: false },
        effects: [{ type: "token", cardId: "ven-t04", amount: 1, location: "base" }],
      },
    ],
  },
};
