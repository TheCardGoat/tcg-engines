import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell } from "../behaviors-helpers.ts";

/** Dragon's Rage, Lee Sin */
export const card: CanonicalCardDefinition = {
  id: "ogn-258-298",
  printings: ["ogn-258-298"],
  // Origins errata: the second choice belongs to a separate reflexive ability.
  behavior: spell(
    [
      { type: "move", to: target, choice: 0 },
      {
        type: "reflexive",
        subject: 0,
        destination: 0,
        ability: {
          targets: [{ kind: "unit", relation: "enemy", here: true, otherThanLinkedSubject: true }],
          effects: [{ type: "fight", first: "subject", second: 0 }],
        },
      },
    ],
    [{ kind: "unit", relation: "enemy" }],
  ),
};
