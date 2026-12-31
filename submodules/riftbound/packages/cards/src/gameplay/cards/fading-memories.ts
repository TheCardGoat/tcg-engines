import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, battlefield, target, spell } from "../behaviors-helpers.ts";

/** Fading Memories */
export const card: CanonicalCardDefinition = {
  id: "ogn-180-298",
  printings: ["ogn-180-298"],
  behavior: spell(
    [{ type: "keyword", keyword: "temporary", amount: 1, duration: "permanent", to: target }],
    [{ oneOf: [{ kind: "unit", battlefield: true }, { kind: "gear" }] }],
  ),
};
