import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Recruit the Vanguard */
export const card: CanonicalCardDefinition = {
  id: "ogs-015-024",
  printings: ["ogs-015-024"],
  behavior: spell(
    [{ type: "token", cardId: "ogn-271-298", amount: 4, location: "choose" }],
    [],
    "action",
  ),
};
