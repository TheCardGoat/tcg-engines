import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, target, spell, damage } from "../behaviors-helpers.ts";

/** Last Breath, Yasuo */
export const card: CanonicalCardDefinition = {
  id: "ogn-260-298",
  printings: ["ogn-260-298"],
  behavior: spell(
    [
      { type: "ready", to: target },
      { type: "damage", amount: { might: target }, source: target, to: { target: 1 } },
    ],
    [friendly, { ...battlefield, relation: "enemy" }],
    "action",
  ),
};
