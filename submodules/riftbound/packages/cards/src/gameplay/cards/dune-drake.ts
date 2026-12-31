import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Dune Drake */
export const card: CanonicalCardDefinition = {
  id: "ogn-131-298",
  printings: ["ogn-131-298"],
  behavior: trigger("attack", [
    {
      type: "if",
      condition: "readyEnemyHere",
      effects: [{ type: "modify", amount: 2, to: "self" }],
    },
  ]),
};
