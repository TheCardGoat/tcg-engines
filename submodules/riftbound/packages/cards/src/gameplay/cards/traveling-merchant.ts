import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, trigger } from "../behaviors-helpers.ts";

/** Traveling Merchant */
export const card: CanonicalCardDefinition = {
  id: "ogn-185-298",
  printings: ["ogn-185-298"],
  behavior: trigger("move", [{ type: "discard", amount: 1 }, draw()]),
};
