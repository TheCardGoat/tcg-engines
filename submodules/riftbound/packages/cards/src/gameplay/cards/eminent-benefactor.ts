import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Eminent Benefactor */
export const card: CanonicalCardDefinition = {
  id: "sfd-152-221",
  printings: ["sfd-152-221"],
  behavior: { effects: [], triggers: [{ event: "hold", effects: [gold(2)] }] },
};
