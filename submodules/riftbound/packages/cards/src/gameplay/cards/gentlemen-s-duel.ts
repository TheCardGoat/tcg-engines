import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, target, spell } from "../behaviors-helpers.ts";

/** Gentlemen's Duel */
export const card: CanonicalCardDefinition = {
  id: "ogs-008-024",
  printings: ["ogs-008-024"],
  behavior: spell(
    [
      { type: "modify", amount: 3, to: target },
      { type: "fight", first: 0, second: 1 },
    ],
    [friendly, { ...unit, relation: "enemy" }],
    "action",
  ),
};
