import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, trigger, keywords } from "../behaviors-helpers.ts";

/** Kai'Sa, Survivor */
export const card: CanonicalCardDefinition = {
  id: "ogn-039-298",
  printings: ["ogn-039-298", "ogn-039a-298", "ven-sp1-006"],
  behavior: { ...trigger("conquer", [draw()]), keywords: { accelerate: 1 } },
};
