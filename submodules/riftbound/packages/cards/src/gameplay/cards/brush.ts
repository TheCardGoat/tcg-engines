import type { CanonicalCardDefinition } from "../definition.ts";

/** Brush */
export const card: CanonicalCardDefinition = {
  id: "unl-t03",
  printings: ["unl-t03"],
  behavior: {
    effects: [],
    unitTagMight: { tags: ["Bird", "Cat", "Dog", "Poro", "Ivern"], amount: 1 },
    triggers: [
      {
        event: "conquer",
        additionalEvents: ["hold"],
        byController: true,
        optional: true,
        effects: [{ type: "swapBattlefieldBack" }],
      },
    ],
  },
};
