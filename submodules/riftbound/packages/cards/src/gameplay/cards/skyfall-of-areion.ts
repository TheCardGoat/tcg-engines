import type { CanonicalCardDefinition } from "../definition.ts";
import { equip, equipment } from "../spiritforged-helpers.ts";

/** Skyfall of Areion */
export const card: CanonicalCardDefinition = {
  id: "sfd-030-221",
  printings: ["sfd-030-221"],
  behavior: {
    ...equipment("fury"),
    activated: [equip("fury", 1)],
    attachment: { shareScoringEffects: true },
  },
};
