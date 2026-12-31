import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** En Garde */
export const card: CanonicalCardDefinition = {
  id: "ogn-046-298",
  printings: ["ogn-046-298"],
  behavior: spell(
    [
      { type: "modify", amount: 1, to: target },
      {
        type: "ifCard",
        to: target,
        condition: "alone",
        effects: [{ type: "modify", amount: 1, to: target }],
      },
    ],
    [friendly],
    "reaction",
  ),
};
