import type { CanonicalCardDefinition } from "../definition.ts";
import { spendToBuff } from "../unleashed-helpers.ts";

/** Crowd Favorite */
export const card: CanonicalCardDefinition = {
  id: "unl-102-219",
  printings: ["unl-102-219"],
  behavior: spendToBuff,
};
