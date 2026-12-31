import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Legion Rearguard */
export const card: CanonicalCardDefinition = {
  id: "ogn-010-298",
  printings: ["ogn-010-298"],
  behavior: keywords({ accelerate: 1 }),
};
