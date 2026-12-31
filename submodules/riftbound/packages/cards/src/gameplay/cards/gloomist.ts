import type { CanonicalCardDefinition } from "../definition.ts";

/** Gloomist */
export const card: CanonicalCardDefinition = {
  id: "unl-193-219",
  printings: ["unl-193-219", "unl-232-219", "unl-232-star-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "hold",
        scope: "friendly",
        optional: true,
        exhaust: true,
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
