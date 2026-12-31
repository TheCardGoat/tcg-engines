import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Brutalizer */
export const card: CanonicalCardDefinition = {
  id: "sfd-042-221",
  printings: ["sfd-042-221"],
  behavior: { ...equipment("calm"), attachment: { attachedThisTurnMight: 2 } },
};
