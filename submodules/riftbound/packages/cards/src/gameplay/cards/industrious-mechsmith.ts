import type { CanonicalCardDefinition } from "../definition.ts";

/** Industrious Mechsmith */
export const card: CanonicalCardDefinition = {
  id: "rad-049-167",
  printings: ["rad-049-167"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [{ type: "token", cardId: "token:mech", amount: 1, location: "here" }],
      },
    ],
  },
};
