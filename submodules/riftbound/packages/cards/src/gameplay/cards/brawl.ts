import type { CanonicalCardDefinition } from "../definition.ts";

/** Brawl */
export const card: CanonicalCardDefinition = {
  id: "rad-004-167",
  printings: ["rad-004-167"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit" }],
    effects: [
      { type: "keyword", keyword: "assault", amount: { might: { target: 0 } }, to: { target: 0 } },
    ],
  },
};
