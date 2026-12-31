import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Blazing Scorcher */
export const card: CanonicalCardDefinition = {
  id: "ogn-001-298",
  printings: ["ogn-001-298"],
  behavior: keywords({ accelerate: 1 }),
};
