import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Last Stand */
export const card: CanonicalCardDefinition = {
  id: "ogn-069-298",
  printings: ["ogn-069-298"],
  behavior: spell(
    [
      { type: "modify", amount: { might: target }, to: target },
      { type: "keyword", keyword: "temporary", amount: 1, to: target, duration: "permanent" },
    ],
    [friendly],
    "action",
  ),
};
