import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Zephyr Sage */
export const card: CanonicalCardDefinition = {
  id: "ogs-005-024",
  printings: ["ogs-005-024"],
  behavior: keywords({ shield: 1 }),
};
