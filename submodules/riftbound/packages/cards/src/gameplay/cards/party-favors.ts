import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, channel, spell } from "../behaviors-helpers.ts";

/** Party Favors */
export const card: CanonicalCardDefinition = {
  id: "ogn-071-298",
  printings: ["ogn-071-298"],
  behavior: spell([
    {
      type: "choose",
      player: "opponent",
      options: [
        { label: "Cards", effects: [draw(), { type: "draw", amount: 1, player: "opponent" }] },
        {
          label: "Runes",
          effects: [
            { type: "channel", amount: 1, exhausted: true },
            { type: "channel", amount: 1, exhausted: true, player: "opponent" },
          ],
        },
      ],
    },
  ]),
};
