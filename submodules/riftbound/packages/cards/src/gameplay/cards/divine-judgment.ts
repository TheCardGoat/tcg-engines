import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, spell, judgmentChoices } from "../behaviors-helpers.ts";

/** Divine Judgment */
export const card: CanonicalCardDefinition = {
  id: "ogn-244-298",
  printings: ["ogn-244-298"],
  behavior: spell([
    {
      type: "if",
      condition: "opponentsTurn",
      effects: [...judgmentChoices("opponent"), ...judgmentChoices("self")],
      otherwise: [...judgmentChoices("self"), ...judgmentChoices("opponent")],
    },
    {
      type: "recycleUnselected",
      from: ["board", "hand"],
      keys: [
        "self:unit",
        "self:gear",
        "self:rune",
        "self:hand",
        "opponent:unit",
        "opponent:gear",
        "opponent:rune",
        "opponent:hand",
      ],
    },
  ]),
};
