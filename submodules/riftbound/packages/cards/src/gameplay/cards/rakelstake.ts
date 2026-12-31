import type { CanonicalCardDefinition } from "../definition.ts";

/** Rakelstake */
export const card: CanonicalCardDefinition = {
  id: "rad-165-167",
  printings: ["rad-165-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        battlefieldController: "eventPlayer",
        firstUnitOrGearPlayHere: true,
        effects: [{ type: "predict" }],
      },
    ],
  },
};
