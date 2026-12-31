import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, trigger } from "../behaviors-helpers.ts";

/** Carnivorous Snapvine */
export const card: CanonicalCardDefinition = {
  id: "ogn-149-298",
  printings: ["ogn-149-298"],
  behavior: trigger(
    "play",
    [{ type: "fight", first: "self", second: 0 }],
    [{ ...battlefield, relation: "enemy" }],
  ),
};
