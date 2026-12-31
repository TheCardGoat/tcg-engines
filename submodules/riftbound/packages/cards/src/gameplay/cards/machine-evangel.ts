import type { CanonicalCardDefinition } from "../definition.ts";
import { deathknell } from "../behaviors-helpers.ts";

/** Machine Evangel */
export const card: CanonicalCardDefinition = {
  id: "ogn-239-298",
  printings: ["ogn-239-298"],
  behavior: deathknell([{ type: "token", cardId: "ogn-271-298", amount: 3, location: "base" }]),
};
