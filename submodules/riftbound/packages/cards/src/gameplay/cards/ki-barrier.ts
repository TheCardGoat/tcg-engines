import type { CanonicalCardDefinition } from "../definition.ts";

/** Ki Barrier */
export const card: CanonicalCardDefinition = {
  id: "ven-126-166",
  printings: ["ven-126-166"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [{ type: "preventNextDamage", to: { target: 0 }, amount: 7 }],
  },
};
