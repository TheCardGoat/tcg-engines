import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, spell } from "../behaviors-helpers.ts";

/** Firestorm */
export const card: CanonicalCardDefinition = {
  id: "ogs-002-024",
  printings: ["ogs-002-024"],
  behavior: spell(
    [{ type: "damageAt", amount: 3, battlefieldTarget: 0, relation: "enemy" }],
    [{ kind: "battlefield" }],
  ),
};
