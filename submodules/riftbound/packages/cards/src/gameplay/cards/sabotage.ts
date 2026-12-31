import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, spell } from "../behaviors-helpers.ts";

/** Sabotage */
export const card: CanonicalCardDefinition = {
  id: "ogn-156-298",
  printings: ["ogn-156-298"],
  behavior: spell([
    {
      type: "selectCards",
      key: "sabotaged",
      from: { hand: "opponent", exceptKind: "unit", reveal: true },
      max: 1,
    },
    { type: "recycleCards", to: { selected: "sabotaged" } },
  ]),
};
