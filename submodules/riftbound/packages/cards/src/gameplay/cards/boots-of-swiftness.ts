import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Boots of Swiftness */
export const card: CanonicalCardDefinition = {
  id: "sfd-133-221",
  printings: ["sfd-133-221"],
  behavior: { ...equipment("chaos"), attachment: { keywords: { ganking: 1 } } },
};
