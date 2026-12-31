import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Jeweled Colossus */
export const card: CanonicalCardDefinition = {
  id: "ogn-086-298",
  printings: ["ogn-086-298"],
  behavior: keywords({ vision: 1, shield: 1 }),
};
