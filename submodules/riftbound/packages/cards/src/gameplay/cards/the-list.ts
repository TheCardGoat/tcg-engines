import type { CanonicalCardDefinition } from "../definition.ts";

/** The List */
export const card: CanonicalCardDefinition = {
  id: "unl-138-219",
  printings: ["unl-138-219"],
  behavior: {
    effects: [],
    chooseTag: { options: "any" },
    activated: [
      {
        exhaust: true,
        targets: [{ kind: "unit", namedTag: true }],
        effects: [{ type: "modify", to: { target: 0 }, amount: -2 }],
      },
    ],
  },
};
