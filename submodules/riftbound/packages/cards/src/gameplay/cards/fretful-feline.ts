import type { CanonicalCardDefinition } from "../definition.ts";

/** Fretful Feline */
export const card: CanonicalCardDefinition = {
  id: "ven-071-166",
  printings: ["ven-071-166"],
  behavior: {
    effects: [],
    triggers: [{ event: "ready", effects: [{ type: "modify", amount: 2, to: "self" }] }],
  },
};
