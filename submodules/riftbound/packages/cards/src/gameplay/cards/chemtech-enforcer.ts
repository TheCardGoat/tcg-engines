import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger, keywords } from "../behaviors-helpers.ts";

/** Chemtech Enforcer */
export const card: CanonicalCardDefinition = {
  id: "ogn-003-298",
  printings: ["ogn-003-298"],
  behavior: { ...trigger("play", [{ type: "discard", amount: 1 }]), keywords: { assault: 2 } },
};
