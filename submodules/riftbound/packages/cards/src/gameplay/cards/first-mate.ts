import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** First Mate */
export const card: CanonicalCardDefinition = {
  id: "ogn-132-298",
  printings: ["ogn-132-298"],
  behavior: trigger("play", [{ type: "ready", to: target }], [{ ...unit, other: true }]),
};
