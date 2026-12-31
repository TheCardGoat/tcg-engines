import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger, keywords } from "../behaviors-helpers.ts";

/** Blastcone Fae */
export const card: CanonicalCardDefinition = {
  id: "ogn-097-298",
  printings: ["ogn-097-298"],
  behavior: {
    ...trigger("play", [{ type: "modify", amount: -2, minimum: 1, to: target }], [unit]),
    keywords: { hidden: 1 },
  },
};
