import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, spell } from "../behaviors-helpers.ts";

/** Invert Timelines */
export const card: CanonicalCardDefinition = {
  id: "ogn-201-298",
  printings: ["ogn-201-298"],
  behavior: spell([
    { type: "discardHand", player: "opponent" },
    { type: "discardHand" },
    { type: "draw", amount: 4, player: "opponent" },
    draw(4),
  ]),
};
