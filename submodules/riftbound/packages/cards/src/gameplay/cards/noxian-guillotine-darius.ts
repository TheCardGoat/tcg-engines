import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, spell, damage } from "../behaviors-helpers.ts";

/** Noxian Guillotine, Darius */
export const card: CanonicalCardDefinition = {
  id: "ogn-254-298",
  printings: ["ogn-254-298"],
  behavior: spell(
    [
      {
        type: "if",
        condition: "legion",
        effects: [{ type: "kill", to: target }],
        otherwise: [
          {
            type: "delay",
            event: "damage",
            to: target,
            once: true,
            ability: { effects: [{ type: "kill", to: "subject" }] },
          },
        ],
      },
    ],
    [unit],
    "action",
  ),
};
