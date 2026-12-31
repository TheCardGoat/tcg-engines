import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, trigger, keywords } from "../behaviors-helpers.ts";

/** Lecturing Yordle */
export const card: CanonicalCardDefinition = {
  id: "ogn-087-298",
  printings: ["ogn-087-298"],
  behavior: { ...trigger("play", [draw()]), keywords: { tank: 1 } },
};
