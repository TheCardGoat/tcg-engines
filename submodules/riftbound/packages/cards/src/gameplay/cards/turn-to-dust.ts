import type { CanonicalCardDefinition } from "../definition.ts";

/** Turn to Dust */
export const card: CanonicalCardDefinition = {
  id: "unl-070-219",
  printings: ["unl-070-219"],
  behavior: {
    targets: [{ kind: "gear" }],
    effects: [
      {
        type: "keyword",
        keyword: "temporary",
        amount: 1,
        duration: "permanent",
        to: { target: 0 },
      },
    ],
  },
};
