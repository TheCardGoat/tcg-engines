import type { CanonicalCardDefinition } from "../definition.ts";
import { unit } from "../behaviors-helpers.ts";

/** Cruel Patron */
export const card: CanonicalCardDefinition = {
  id: "ogn-208-298",
  printings: ["ogn-208-298"],
  behavior: { effects: [], cardCosts: [{ type: "kill", amount: 1, kinds: ["unit"] }] },
};
