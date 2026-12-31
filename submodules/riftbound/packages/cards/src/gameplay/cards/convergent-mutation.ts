import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, spell } from "../behaviors-helpers.ts";

/** Convergent Mutation */
export const card: CanonicalCardDefinition = {
  id: "ogn-108-298",
  printings: ["ogn-108-298"],
  behavior: spell(
    [
      {
        type: "increaseMightTo",
        amount: { might: { target: 1 } },
        to: target,
      },
    ],
    [friendly, { ...friendly, differentFrom: 0 }],
    "reaction",
  ),
};
