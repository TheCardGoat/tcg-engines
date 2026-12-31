import type { CanonicalCardDefinition } from "../definition.ts";

/** Scrutinizing Sergeant */
export const card: CanonicalCardDefinition = {
  id: "unl-157-219",
  printings: ["unl-157-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        effects: [{ type: "gainXp", amount: { count: { kind: "unit", relation: "friendly" } } }],
      },
    ],
  },
};
