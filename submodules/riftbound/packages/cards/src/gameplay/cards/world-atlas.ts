import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment, gold } from "../spiritforged-helpers.ts";

/** World Atlas */
export const card: CanonicalCardDefinition = {
  id: "sfd-086-221",
  printings: ["sfd-086-221"],
  behavior: {
    ...equipment("mind"),
    attachment: { triggers: [{ event: "hold", effects: [gold(2)] }] },
  },
};
