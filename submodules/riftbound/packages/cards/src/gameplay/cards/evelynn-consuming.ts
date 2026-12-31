import type { CanonicalCardDefinition } from "../definition.ts";

/** Evelynn, Consuming */
export const card: CanonicalCardDefinition = {
  id: "rad-090-167",
  printings: ["rad-090-167", "rad-090a-167"],
  behavior: {
    effects: [],
    keywords: { ambush: 1 },
    triggers: [
      {
        event: "play",
        scope: "friendly",
        subject: { card: true, fromHidden: true },
        effects: [
          { type: "ready", to: "self" },
          { type: "modify", amount: 1, to: "self" },
        ],
      },
    ],
  },
};
