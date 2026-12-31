import type { CanonicalCardDefinition } from "../definition.ts";

/** Dropboarder */
export const card: CanonicalCardDefinition = {
  id: "sfd-072-221",
  printings: ["sfd-072-221"],
  behavior: {
    effects: [],
    triggers: [
      {
        event: "play",
        condition: { controlledCount: { kind: "gear", minimum: 2 } },
        effects: [{ type: "ready", to: "self" }],
      },
    ],
  },
};
