import type { CanonicalCardDefinition } from "../definition.ts";

/** Spectral Centaur */
export const card: CanonicalCardDefinition = {
  id: "unl-068-219",
  printings: ["unl-068-219"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "death",
        scope: "friendly",
        subject: { kind: "unit", other: true },
        effects: [{ type: "modify", amount: 2, to: "self" }],
      },
    ],
  },
};
