import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, spell, damage } from "../behaviors-helpers.ts";

/** Cannon Barrage */
export const card: CanonicalCardDefinition = {
  id: "ogn-127-298",
  printings: ["ogn-127-298"],
  behavior: spell(
    [{ type: "damage", amount: 2, to: { all: { ...unit, relation: "enemy", inCombat: true } } }],
    [],
    "reaction",
  ),
};
