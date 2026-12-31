import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, trigger, damage } from "../behaviors-helpers.ts";

/** Tibbers, Annie */
export const card: CanonicalCardDefinition = {
  id: "ogs-018-024",
  printings: ["ogs-018-024"],
  behavior: trigger("play", [{ type: "damage", amount: 3, to: { all: battlefield } }]),
};
