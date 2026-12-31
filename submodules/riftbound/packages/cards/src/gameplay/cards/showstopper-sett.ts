import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, target, spell } from "../behaviors-helpers.ts";

/** Showstopper, Sett */
export const card: CanonicalCardDefinition = {
  id: "ogn-270-298",
  printings: ["ogn-270-298"],
  behavior: spell(
    [
      { type: "buff", to: target },
      { type: "move", to: target, choice: 0, restriction: "battlefield" },
    ],
    [{ ...friendly, base: true }],
  ),
};
