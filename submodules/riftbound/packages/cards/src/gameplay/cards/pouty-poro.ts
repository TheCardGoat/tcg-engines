import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Pouty Poro */
export const card: CanonicalCardDefinition = {
  id: "ogn-013-298",
  printings: ["ogn-013-298", "unl-220-219"],
  behavior: keywords({ deflect: 1 }),
};
