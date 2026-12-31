import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, trigger, damage } from "../behaviors-helpers.ts";

/** Anivia, Primal */
export const card: CanonicalCardDefinition = {
  id: "ogn-148-298",
  printings: ["ogn-148-298"],
  behavior: trigger("attack", [
    { type: "damage", amount: 3, to: { all: { ...unit, relation: "enemy", here: true } } },
  ]),
};
