import type { CanonicalCardDefinition } from "../definition.ts";
import { seal } from "../behaviors-helpers.ts";

/** Seal of Unity */
export const card: CanonicalCardDefinition = {
  id: "ogn-245-298",
  printings: ["ogn-245-298", "sfd-238-221"],
  behavior: seal("order"),
};
