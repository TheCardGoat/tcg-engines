import type { CanonicalCardDefinition } from "../definition.ts";

/** Ripper's Bay */
export const card: CanonicalCardDefinition = {
  id: "unl-214-219",
  printings: ["unl-214-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "return",
        battlefieldController: "eventPlayer",
        subject: { kind: "unit", here: true },
        optional: true,
        cost: { energy: 1, power: 0, domains: [] },
        effects: [{ type: "channel", amount: 1, exhausted: true }],
      },
    ],
  },
};
