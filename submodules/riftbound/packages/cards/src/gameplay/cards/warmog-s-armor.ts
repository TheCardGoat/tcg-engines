import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Warmog's Armor */
export const card: CanonicalCardDefinition = {
  id: "sfd-108-221",
  printings: ["sfd-108-221"],
  behavior: {
    ...equipment("body"),
    attachment: { triggers: [{ event: "conquer", effects: [{ type: "buff", to: "self" }] }] },
  },
};
