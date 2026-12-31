import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, spell } from "../behaviors-helpers.ts";

/** Decisive Strike, Garen */
export const card: CanonicalCardDefinition = {
  id: "ogs-024-024",
  printings: ["ogs-024-024"],
  behavior: spell([{ type: "modify", amount: 2, to: { all: friendly } }], [], "action"),
};
