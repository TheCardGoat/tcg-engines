import type { CanonicalCardDefinition } from "../definition.ts";
import { equip } from "../spiritforged-helpers.ts";

/** Svellsongur */
export const card: CanonicalCardDefinition = {
  id: "sfd-059-221",
  printings: ["sfd-059-221"],
  behavior: { effects: [], copyUnitTextOnAttach: true, activated: [equip("calm", 1)] },
};
