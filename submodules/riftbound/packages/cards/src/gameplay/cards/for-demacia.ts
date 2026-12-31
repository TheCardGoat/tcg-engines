import type { CanonicalCardDefinition } from "../definition.ts";

/** For Demacia! */
export const card: CanonicalCardDefinition = {
  id: "rad-117-167",
  printings: ["rad-117-167"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "battlefield" }],
    effects: [
      {
        type: "keyword",
        keyword: "shield",
        amount: 2,
        to: { atBattlefield: 0, relation: "friendly" },
      },
    ],
  },
};
