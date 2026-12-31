import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment, gold } from "../spiritforged-helpers.ts";

/** Cull */
export const card: CanonicalCardDefinition = {
  id: "sfd-134-221",
  printings: ["sfd-134-221"],
  behavior: {
    ...equipment("chaos"),
    attachment: { triggers: [{ event: "conquer", effects: [gold()] }] },
  },
};
