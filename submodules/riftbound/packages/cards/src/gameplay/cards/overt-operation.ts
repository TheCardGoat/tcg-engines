import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, spell } from "../behaviors-helpers.ts";

/** Overt Operation */
export const card: CanonicalCardDefinition = {
  id: "ogn-153-298",
  printings: ["ogn-153-298"],
  behavior: spell(
    [
      { type: "readyBySpendingBuff", to: { all: friendly } },
      { type: "buff", to: { all: friendly } },
    ],
    [],
    "action",
  ),
};
