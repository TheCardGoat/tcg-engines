import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell, damage } from "../behaviors-helpers.ts";

/** Final Spark, Lux */
export const card: CanonicalCardDefinition = {
  id: "ogs-022-024",
  printings: ["ogs-022-024"],
  behavior: spell([{ type: "damage", amount: 8, to: target }], [unit], "action"),
};
