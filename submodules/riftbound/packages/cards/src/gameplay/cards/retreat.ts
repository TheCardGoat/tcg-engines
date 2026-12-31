import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, channel, spell } from "../behaviors-helpers.ts";

/** Retreat */
export const card: CanonicalCardDefinition = {
  id: "ogn-104-298",
  printings: ["ogn-104-298"],
  behavior: spell(
    [
      { type: "remember", key: "returned", from: target },
      { type: "return", to: target },
      {
        type: "channel",
        amount: 1,
        exhausted: true,
        player: { remembered: "returned", who: "owner" },
      },
    ],
    [friendly],
    "reaction",
  ),
};
