import type { CanonicalCardDefinition } from "../definition.ts";

/** Shadow's Call */
export const card: CanonicalCardDefinition = {
  id: "unl-165-219",
  printings: ["unl-165-219"],
  behavior: {
    targets: [{ kind: "unit", relation: "friendly", withoutKeyword: "temporary" }],
    effects: [
      {
        type: "keyword",
        to: { target: 0 },
        keyword: "temporary",
        amount: 1,
        duration: "permanent",
      },
      { type: "draw", amount: 2 },
    ],
  },
};
