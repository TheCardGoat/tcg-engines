import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Hexdrinker */
export const card: CanonicalCardDefinition = {
  id: "sfd-102-221",
  printings: ["sfd-102-221"],
  behavior: { ...equipment("body"), attachment: { keywords: { deflect: 1 } } },
};
