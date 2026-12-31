import type { CanonicalCardDefinition } from "../definition.ts";

/** Simian Ancestor */
export const card: CanonicalCardDefinition = {
  id: "sfd-047-221",
  printings: ["sfd-047-221"],
  behavior: {
    effects: [],
    triggers: [{ event: "buff", byController: true, effects: [{ type: "ready", to: "self" }] }],
  },
};
