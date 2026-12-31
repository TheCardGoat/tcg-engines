import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, spell } from "../behaviors-helpers.ts";

/** Siphon Power, Viktor */
export const card: CanonicalCardDefinition = {
  id: "ogn-266-298",
  printings: ["ogn-266-298"],
  behavior: spell(
    [
      { type: "modify", amount: 1, to: { atBattlefield: 0, relation: "friendly" } },
      { type: "modify", amount: -1, minimum: 1, to: { atBattlefield: 0, relation: "enemy" } },
    ],
    [{ kind: "battlefield" }],
    "reaction",
  ),
};
