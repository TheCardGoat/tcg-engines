import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Plundering Poro */
export const card: CanonicalCardDefinition = {
  id: "sfd-069-221",
  printings: ["sfd-069-221", "unl-222-219"],
  behavior: { effects: [], triggers: [{ event: "conquer", effects: [gold()] }] },
};
