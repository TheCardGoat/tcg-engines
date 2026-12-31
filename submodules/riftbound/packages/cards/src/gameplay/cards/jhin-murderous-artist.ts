import type { CanonicalCardDefinition } from "../definition.ts";

/** Jhin, Murderous Artist */
export const card: CanonicalCardDefinition = {
  id: "unl-022-219",
  printings: ["unl-022-219", "unl-022a-219"],
  behavior: {
    effects: [],
    keywords: { deflect: 1, ganking: 1 },
    triggers: [{ event: "move", effects: [{ type: "add", energy: 1, power: "universal" }] }],
  },
};
