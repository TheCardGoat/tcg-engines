import type { CanonicalCardDefinition } from "../definition.ts";

/** Green Father */
export const card: CanonicalCardDefinition = {
  id: "unl-195-219",
  printings: ["unl-195-219", "unl-233-219", "unl-233-star-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "conquer",
        additionalEvents: ["hold"],
        scope: "friendly",
        optional: true,
        exhaust: true,
        effects: [{ type: "replaceBattlefield", cardId: "unl-t03" }],
      },
    ],
  },
};
