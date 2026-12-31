import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Treasure Hunter */
export const card: CanonicalCardDefinition = {
  id: "sfd-130-221",
  printings: ["sfd-130-221"],
  behavior: { effects: [], triggers: [{ event: "move", effects: [gold()] }] },
};
