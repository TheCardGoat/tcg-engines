import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, draw, spell, damage } from "../behaviors-helpers.ts";

/** Shakedown */
export const card: CanonicalCardDefinition = {
  id: "ogn-033-298",
  printings: ["ogn-033-298"],
  behavior: spell(
    [
      {
        type: "choose",
        player: { controllerOf: 0 },
        options: [
          { label: "Let the spell's controller draw two cards", effects: [draw(2)] },
          {
            label: "Deal six damage to my unit",
            effects: [{ type: "damage", amount: 6, to: target }],
          },
        ],
      },
    ],
    [{ ...unit, relation: "enemy" }],
    "reaction",
  ),
};
