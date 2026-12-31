import type { CanonicalCardDefinition } from "../definition.ts";

/** Resource Extractor */
export const card: CanonicalCardDefinition = {
  id: "rad-052-167",
  printings: ["rad-052-167"],
  behavior: {
    effects: [],
    keywords: { deploy: 1 },
    triggers: [
      {
        event: "end",
        condition: "sourceAtControlledBattlefield",
        effects: [
          { type: "token", cardId: "unl-t05", amount: 1, location: "base", exhausted: true },
        ],
      },
    ],
  },
};
