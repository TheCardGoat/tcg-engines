import type { CanonicalCardDefinition } from "../definition.ts";

/** Fresh Beans */
export const card: CanonicalCardDefinition = {
  id: "unl-011-219",
  printings: ["unl-011-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { kind: "unit" },
        condition: "inShowdown",
        optional: true,
        exhaust: true,
        effects: [{ type: "draw", amount: 1 }],
      },
    ],
  },
};
