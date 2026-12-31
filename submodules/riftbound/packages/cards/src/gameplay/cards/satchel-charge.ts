import type { CanonicalCardDefinition } from "../definition.ts";

/** Satchel Charge */
export const card: CanonicalCardDefinition = {
  id: "rad-096-167",
  printings: ["rad-096-167"],
  behavior: {
    timing: "action",
    targets: [{ kind: "unit", relation: "friendly" }],
    effects: [
      { type: "move", to: { target: 0 }, choice: 0 },
      { type: "token", cardId: "token:bomb", amount: 1, location: "choose" },
    ],
  },
};
