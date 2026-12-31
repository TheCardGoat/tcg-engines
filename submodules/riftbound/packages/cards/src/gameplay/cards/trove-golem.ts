import type { CanonicalCardDefinition } from "../definition.ts";
import { gold } from "../spiritforged-helpers.ts";

/** Trove Golem */
export const card: CanonicalCardDefinition = {
  id: "sfd-174-221",
  printings: ["sfd-174-221"],
  behavior: { effects: [], triggers: [{ event: "play", effects: [gold(4)] }] },
};
