import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Shen, Kinkou */
export const card: CanonicalCardDefinition = {
  id: "ogn-241-298",
  printings: ["ogn-241-298"],
  behavior: { ...keywords({ shield: 2, tank: 1 }), timing: "reaction" },
};
