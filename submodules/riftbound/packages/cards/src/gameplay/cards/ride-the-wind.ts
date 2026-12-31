import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Ride the Wind */
export const card: CanonicalCardDefinition = {
  id: "ogn-173-298",
  printings: ["ogn-173-298"],
  behavior: spell(
    [
      { type: "move", to: target, choice: 0 },
      { type: "ready", to: target },
    ],
    [friendly],
    "action",
  ),
};
