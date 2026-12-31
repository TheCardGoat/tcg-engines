import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger, keywords } from "../behaviors-helpers.ts";

/** Jinx, Demolitionist */
export const card: CanonicalCardDefinition = {
  id: "ogn-030-298",
  printings: ["ogn-030-298", "ogn-030a-298", "ven-168-166"],
  behavior: {
    ...trigger("play", [{ type: "discard", amount: 2 }]),
    keywords: { assault: 2, accelerate: 1 },
  },
};
