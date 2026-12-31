import type { CanonicalCardDefinition } from "../definition.ts";

/** War Scout */
export const card: CanonicalCardDefinition = {
  id: "rad-008-167",
  printings: ["rad-008-167"],
  behavior: {
    effects: [],
    keywords: { accelerate: 1 },
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit" }],
        effects: [{ type: "modify", amount: 2, to: { target: 0 } }],
      },
    ],
  },
};
