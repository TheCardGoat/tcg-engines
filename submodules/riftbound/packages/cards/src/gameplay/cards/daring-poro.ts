import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Daring Poro */
export const card: CanonicalCardDefinition = {
  id: "ogn-210-298",
  printings: ["ogn-210-298", "unl-225-219"],
  behavior: keywords({ assault: 1 }),
};
