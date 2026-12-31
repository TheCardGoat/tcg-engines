import type { CanonicalCardDefinition } from "../definition.ts";

/** Overzealous Fan */
export const card: CanonicalCardDefinition = {
  id: "sfd-128-221",
  printings: ["sfd-128-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "defend",
        optional: true,
        cardCosts: [{ type: "kill", amount: 1, self: true }],
        targets: [{ kind: "unit", attacking: true }],
        effects: [{ type: "moveToBase", to: { target: 0 } }],
      },
    ],
  },
};
