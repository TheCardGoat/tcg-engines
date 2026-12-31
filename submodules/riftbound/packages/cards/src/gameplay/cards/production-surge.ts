import type { CanonicalCardDefinition } from "../definition.ts";

/** Production Surge */
export const card: CanonicalCardDefinition = {
  id: "sfd-076-221",
  printings: ["sfd-076-221"],
  behavior: {
    discount: "friendlyMech",
    effects: [
      { type: "token", cardId: "token:mech", amount: 1, location: "base" },
      { type: "draw", amount: 1 },
    ],
  },
};
