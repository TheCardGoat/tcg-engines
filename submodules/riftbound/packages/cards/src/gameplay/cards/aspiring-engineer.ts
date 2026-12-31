import type { CanonicalCardDefinition } from "../definition.ts";

/** Aspiring Engineer */
export const card: CanonicalCardDefinition = {
  id: "sfd-061-221",
  printings: ["sfd-061-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        targets: [{ kind: "gear", zone: "trash", owner: "self" }],
        effects: [{ type: "return", to: { target: 0 } }],
      },
    ],
  },
};
