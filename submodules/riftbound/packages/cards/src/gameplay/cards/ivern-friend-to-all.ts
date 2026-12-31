import type { CanonicalCardDefinition } from "../definition.ts";

/** Ivern, Friend to All */
export const card: CanonicalCardDefinition = {
  id: "unl-177-219",
  printings: ["unl-177-219", "unl-177a-219"],
  behavior: {
    effects: [],
    chooseTag: { options: ["Bird", "Cat", "Dog", "Poro"], gain: true },
    triggers: (["conquer", "hold"] as const).map((event) => ({
      event,
      effects: [
        {
          type: "if",
          condition: {
            all: ["Bird", "Cat", "Dog", "Poro"].map((tag) => ({
              controlledCount: { kind: "unit", minimum: 1, tag },
            })),
          },
          effects: [{ type: "points", amount: 1 }],
        },
      ],
    })),
  },
};
