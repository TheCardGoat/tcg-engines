import type { CanonicalCardDefinition } from "../definition.ts";

/** Dusk Rose Lab */
export const card: CanonicalCardDefinition = {
  id: "unl-209-219",
  printings: ["unl-209-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "begin",
        byController: true,
        optional: true,
        cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"], here: true }],
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
