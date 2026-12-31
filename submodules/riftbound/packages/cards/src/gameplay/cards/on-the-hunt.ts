import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly } from "../spiritforged-helpers.ts";

/** On the Hunt */
export const card: CanonicalCardDefinition = {
  id: "sfd-204-221",
  printings: ["sfd-204-221"],
  behavior: { effects: [{ type: "ready", to: { all: friendly } }] },
};
