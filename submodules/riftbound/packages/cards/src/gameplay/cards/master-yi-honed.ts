import type { CanonicalCardDefinition } from "../definition.ts";
import { keywords } from "../behaviors-helpers.ts";

/** Master Yi, Honed */
export const card: CanonicalCardDefinition = {
  id: "ogs-009-024",
  printings: ["ogs-009-024"],
  behavior: { ...keywords({ ganking: 1 }), entersReady: true },
};
