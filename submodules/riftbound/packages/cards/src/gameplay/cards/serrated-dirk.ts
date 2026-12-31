import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Serrated Dirk */
export const card: CanonicalCardDefinition = {
  id: "sfd-009-221",
  printings: ["sfd-009-221"],
  behavior: { ...equipment("fury"), attachment: { keywords: { assault: 2 } } },
};
