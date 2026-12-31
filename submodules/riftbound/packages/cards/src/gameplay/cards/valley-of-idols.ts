import type { CanonicalCardDefinition } from "../definition.ts";

/** Valley of Idols */
export const card: CanonicalCardDefinition = {
  id: "unl-218-219",
  printings: ["unl-218-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        battlefieldController: "eventPlayer",
        subject: { kind: "unit", here: true },
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "buff", to: "subject" }],
      },
    ],
  },
};
