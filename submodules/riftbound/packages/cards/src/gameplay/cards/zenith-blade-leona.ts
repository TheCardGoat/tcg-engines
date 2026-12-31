import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, friendly, battlefield, target, spell } from "../behaviors-helpers.ts";

/** Zenith Blade, Leona */
export const card: CanonicalCardDefinition = {
  id: "ogn-262-298",
  printings: ["ogn-262-298"],
  behavior: spell(
    [
      { type: "stun", to: target },
      {
        type: "choose",
        options: [
          {
            label: "Move the friendly unit",
            effects: [{ type: "moveToLocation", to: { target: 1 }, of: target }],
          },
          { label: "Keep the friendly unit in place", effects: [] },
        ],
      },
    ],
    [{ ...battlefield, relation: "enemy" }, friendly],
    "action",
  ),
};
