import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Portal Rescue */
export const card: CanonicalCardDefinition = {
  id: "ogn-102-298",
  printings: ["ogn-102-298"],
  behavior: spell(
    [
      {
        type: "playCard",
        to: target,
        ignoreCost: "base",
        location: "base",
        banishFirst: true,
        controller: "owner",
      },
    ],
    [friendly],
    "action",
  ),
};
