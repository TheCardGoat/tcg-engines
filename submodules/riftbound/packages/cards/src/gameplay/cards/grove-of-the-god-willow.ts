import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, trigger } from "../behaviors-helpers.ts";

/** Grove of the God-Willow */
export const card: CanonicalCardDefinition = {
  id: "ogn-280-298",
  printings: ["ogn-280-298"],
  behavior: trigger("hold", [draw()]),
};
