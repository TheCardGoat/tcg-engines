import type { CanonicalCardDefinition } from "../definition.ts";

/** Nine-Tailed Fox */
export const card: CanonicalCardDefinition = {
  id: "ogn-255-298",
  printings: ["ogn-255-298", "ogn-303-298", "ogn-303-star-298"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "attack",
        scope: "enemy",
        condition: "controlledBattlefield",
        effects: [{ type: "modify", amount: -1, minimum: 1, to: "subject" }],
      },
    ],
  },
};
