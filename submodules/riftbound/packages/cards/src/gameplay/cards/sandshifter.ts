import type { CanonicalCardDefinition } from "../definition.ts";

/** Sandshifter */
export const card: CanonicalCardDefinition = {
  id: "sfd-158-221",
  printings: ["sfd-158-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "unit", relation: "enemy", maxMight: 3 }],
        effects: [{ type: "kill", to: { target: 0 } }],
      },
    ],
  },
};
