import type { CanonicalCardDefinition } from "../definition.ts";

/** Pyke, Returned */
export const card: CanonicalCardDefinition = {
  id: "unl-145-219",
  printings: ["unl-145-219", "unl-145a-219"],
  behavior: {
    effects: [],
    keywords: { hidden: 1, backline: 1 },
    triggers: [
      {
        event: "death",
        scope: "enemy",
        subject: { kind: "unit" },
        condition: "sourceAtBattlefield",
        oncePerTurn: true,
        effects: [
          { type: "token", cardId: "unl-t05", amount: 1, location: "base", exhausted: true },
        ],
      },
    ],
  },
};
