import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, keywords } from "../behaviors-helpers.ts";

/** Volibear, Imposing */
export const card: CanonicalCardDefinition = {
  id: "ogn-158-298",
  printings: ["ogn-158-298", "ogn-158a-298"],
  behavior: {
    effects: [],
    keywords: { shield: 3, tank: 1 },
    triggers: [
      {
        event: "move",
        eventPlayer: "movementActor",
        scope: "enemy",
        condition: "moveOtherBattlefield",
        oncePerEvent: true,
        effects: [draw()],
      },
    ],
  },
};
