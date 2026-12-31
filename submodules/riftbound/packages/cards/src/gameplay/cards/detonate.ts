import type { CanonicalCardDefinition } from "../definition.ts";

/** Detonate */
export const card: CanonicalCardDefinition = {
  id: "sfd-005-221",
  printings: ["sfd-005-221"],
  behavior: {
    targets: [{ kind: "gear" }],
    effects: [
      { type: "remember", key: "victim", from: { target: 0 } },
      { type: "kill", to: { target: 0 } },
      { type: "draw", amount: 2, player: { remembered: "victim", who: "controller" } },
    ],
  },
};
