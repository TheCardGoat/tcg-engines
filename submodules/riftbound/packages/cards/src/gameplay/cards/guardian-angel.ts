import type { CanonicalCardDefinition } from "../definition.ts";
import { equipment } from "../spiritforged-helpers.ts";

/** Guardian Angel */
export const card: CanonicalCardDefinition = {
  id: "sfd-051-221",
  printings: ["sfd-051-221"],
  behavior: {
    ...equipment("calm"),
    attachment: { deathReplacement: { type: "sacrificeEquipment" } },
  },
};
