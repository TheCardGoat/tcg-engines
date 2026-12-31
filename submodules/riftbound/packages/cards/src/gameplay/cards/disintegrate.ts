import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, draw, spell, damage } from "../behaviors-helpers.ts";

/** Disintegrate */
export const card: CanonicalCardDefinition = {
  id: "ogn-005-298",
  printings: ["ogn-005-298"],
  behavior: spell(
    [
      { type: "damage", amount: 3, to: target },
      { type: "onKill", to: target, ability: { effects: [draw()] } },
    ],
    [battlefield],
    "action",
  ),
};
