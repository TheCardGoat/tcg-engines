import type { CanonicalCardDefinition } from "../definition.ts";

/** Friendship */
export const card: CanonicalCardDefinition = {
  id: "unl-046-219",
  printings: ["unl-046-219"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [
      {
        type: "modify",
        to: { target: 0 },
        amount: {
          distinctTags: {
            tags: ["Bird", "Cat", "Dog", "Poro"],
            among: { kind: "unit", relation: "friendly" },
          },
        },
      },
    ],
  },
};
