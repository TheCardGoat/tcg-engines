import type { CanonicalCardDefinition } from "../definition.ts";
import { seal } from "../behaviors-helpers.ts";

/** Seal of Discord */
export const card: CanonicalCardDefinition = {
  id: "ogn-204-298",
  printings: ["ogn-204-298", "sfd-234-221"],
  behavior: seal("chaos"),
};
