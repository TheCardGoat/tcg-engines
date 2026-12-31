import type { CanonicalCardDefinition } from "../definition.ts";

/** Star Spring */
export const card: CanonicalCardDefinition = {
  id: "unl-215-219",
  printings: ["unl-215-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        battlefieldController: "eventPlayer",
        firstNonTokenUnitPlayHere: true,
        subject: { kind: "unit", token: false, here: true },
        optional: true,
        targets: [{ kind: "unit", relation: "friendly", here: true, otherThanLinkedSubject: true }],
        effects: [{ type: "moveToBase", to: { target: 0 } }],
      },
    ],
  },
};
