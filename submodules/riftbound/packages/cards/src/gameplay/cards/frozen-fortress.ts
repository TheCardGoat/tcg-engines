import type { CanonicalCardDefinition } from "../definition.ts";

/** Frozen Fortress */
export const card: CanonicalCardDefinition = {
  id: "unl-212-219",
  printings: ["unl-212-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        effects: [{ type: "damage", to: { all: { kind: "unit", here: true } }, amount: 1 }],
      },
    ],
  },
};
