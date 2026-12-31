import type { CanonicalCardDefinition } from "../definition.ts";
import { seal } from "../behaviors-helpers.ts";

/** Seal of Focus */
export const card: CanonicalCardDefinition = {
  id: "ogn-081-298",
  printings: ["ogn-081-298", "sfd-226-221"],
  behavior: seal("calm"),
};
