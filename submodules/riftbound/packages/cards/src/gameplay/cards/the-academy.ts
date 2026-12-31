import type { CanonicalCardDefinition } from "../definition.ts";

/** The Academy */
export const card: CanonicalCardDefinition = {
  id: "unl-216-219",
  printings: ["unl-216-219"],
  behavior: {
    effects: [],
    triggers: [{ event: "hold", effects: [{ type: "nextSpell", repeat: true }] }],
  },
};
