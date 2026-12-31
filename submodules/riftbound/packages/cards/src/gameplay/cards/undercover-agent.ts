import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, deathknell } from "../behaviors-helpers.ts";

/** Undercover Agent */
export const card: CanonicalCardDefinition = {
  id: "ogn-178-298",
  printings: ["ogn-178-298"],
  behavior: deathknell([{ type: "discard", amount: 2 }, draw(2)]),
};
