import type { CanonicalCardDefinition } from "../definition.ts";
import { seal } from "../behaviors-helpers.ts";

/** Seal of Strength */
export const card: CanonicalCardDefinition = {
  id: "ogn-163-298",
  printings: ["ogn-163-298", "sfd-231-221"],
  behavior: seal("body"),
};
