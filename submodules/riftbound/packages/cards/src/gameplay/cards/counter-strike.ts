import type { CanonicalCardDefinition } from "../definition.ts";

/** Counter Strike */
export const card: CanonicalCardDefinition = {
  id: "sfd-194-221",
  printings: ["sfd-194-221"],
  behavior: {
    timing: "reaction",
    targets: [{ kind: "unit" }],
    effects: [
      { type: "preventNextDamage", to: { target: 0 } },
      { type: "draw", amount: 1 },
    ],
  },
};
