import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, target, trigger } from "../behaviors-helpers.ts";

/** Kinkou Monk */
export const card: CanonicalCardDefinition = {
  id: "ogn-141-298",
  printings: ["ogn-141-298"],
  behavior: trigger(
    "play",
    [{ type: "buff", to: target }],
    [{ ...friendly, other: true, min: 0, max: 2 }],
  ),
};
