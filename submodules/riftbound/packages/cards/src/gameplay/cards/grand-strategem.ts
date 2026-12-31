import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, spell } from "../behaviors-helpers.ts";

/** Grand Strategem */
export const card: CanonicalCardDefinition = {
  id: "ogn-233-298",
  printings: ["ogn-233-298"],
  behavior: spell([{ type: "modify", amount: 5, to: { all: friendly } }], [], "action"),
};
