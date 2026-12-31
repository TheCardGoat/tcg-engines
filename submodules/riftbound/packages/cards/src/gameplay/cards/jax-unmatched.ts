import type { CanonicalCardDefinition } from "../definition.ts";

/** Jax, Unmatched */
export const card: CanonicalCardDefinition = {
  id: "sfd-054-221",
  printings: ["sfd-054-221", "sfd-054a-221"],
  // Spiritforged errata: the Quick-Draw grant applies everywhere, including on the board.
  behavior: { effects: [], keywords: { deflect: 1 }, passive: "equipmentQuickDraw" },
};
