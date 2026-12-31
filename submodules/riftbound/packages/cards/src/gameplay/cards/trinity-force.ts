import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Trinity Force */
export const card: CanonicalCardDefinition = {
  id: "sfd-115-221",
  printings: ["sfd-115-221"],
  behavior: {
    ...equipment("body"),
    attachment: { triggers: [{ event: "hold", effects: [{ type: "points", amount: 1 }] }] },
  },
};
