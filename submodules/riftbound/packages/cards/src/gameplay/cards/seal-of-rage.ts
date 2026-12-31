import type { CanonicalCardDefinition } from "../definition.ts";
import { seal } from "../behaviors-helpers.ts";

/** Seal of Rage */
export const card: CanonicalCardDefinition = {
  id: "ogn-040-298",
  printings: ["ogn-040-298", "sfd-222-221"],
  behavior: seal("fury"),
};
