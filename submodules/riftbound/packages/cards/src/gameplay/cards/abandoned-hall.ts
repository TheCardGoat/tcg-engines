import type { CanonicalCardDefinition } from "../definition.ts";

/** Abandoned Hall */
export const card: CanonicalCardDefinition = {
  id: "unl-205-219",
  printings: ["unl-205-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        battlefieldController: "eventPlayer",
        subject: { kind: "spell" },
        optional: true,
        targets: [{ kind: "unit", relation: "friendly", here: true }],
        effects: [{ type: "modify", amount: 1, to: { target: 0 } }],
      },
    ],
  },
};
