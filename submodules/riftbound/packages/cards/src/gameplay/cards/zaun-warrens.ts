import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, trigger } from "../behaviors-helpers.ts";

/** Zaun Warrens */
export const card: CanonicalCardDefinition = {
  id: "ogn-298-298",
  printings: ["ogn-298-298"],
  behavior: trigger("conquer", [{ type: "discard", amount: 1 }, draw()]),
};
