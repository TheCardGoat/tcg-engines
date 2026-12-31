import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Doran's Shield */
export const card: CanonicalCardDefinition = {
  id: "sfd-033-221",
  printings: ["sfd-033-221"],
  behavior: { ...equipment("calm"), attachment: { keywords: { tank: 1 } } },
};
