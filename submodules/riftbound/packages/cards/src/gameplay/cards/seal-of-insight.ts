import type { CanonicalCardDefinition } from "../definition.ts";
import { seal } from "../behaviors-helpers.ts";

/** Seal of Insight */
export const card: CanonicalCardDefinition = {
  id: "ogn-120-298",
  printings: ["ogn-120-298", "sfd-229-221"],
  behavior: seal("mind"),
};
