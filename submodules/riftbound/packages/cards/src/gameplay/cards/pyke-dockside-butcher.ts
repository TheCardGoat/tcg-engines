import type { CanonicalCardDefinition } from "../definition.ts";

/** Pyke, Dockside Butcher */
export const card: CanonicalCardDefinition = {
  id: "unl-028-219",
  printings: ["unl-028-219", "unl-028a-219"],
  behavior: {
    effects: [],
    keywords: { hidden: 1, ganking: 1 },
    additionalCost: { power: 1 },
    triggers: [
      {
        event: "play",
        requiresAdditionalCost: true,
        effects: [
          { type: "ready", to: "self" },
          { type: "modify", amount: 2, to: "self" },
        ],
      },
    ],
  },
};
