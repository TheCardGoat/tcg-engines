import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, deathknell, damage } from "../behaviors-helpers.ts";

/** Kog'Maw, Caustic */
export const card: CanonicalCardDefinition = {
  id: "ogn-190-298",
  printings: ["ogn-190-298"],
  behavior: deathknell([
    { type: "damage", amount: 4, to: { all: { ...battlefield, here: true } } },
  ]),
};
