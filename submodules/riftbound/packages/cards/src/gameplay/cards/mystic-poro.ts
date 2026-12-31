import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Mystic Poro */
export const card: CanonicalCardDefinition = {
  id: "ogn-171-298",
  printings: ["ogn-171-298", "unl-224-219"],
  behavior: keywords({ vision: 1 }),
};
