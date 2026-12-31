import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** The Candlelit Sanctum */
export const card: CanonicalCardDefinition = {
  id: "ogn-291-298",
  printings: ["ogn-291-298"],
  behavior: trigger("conquer", [
    {
      type: "inspectDeck",
      amount: 2,
      remainder: "kept",
      orderRemainder: true,
      select: { optional: true, max: 2, destination: "recycle" },
    },
  ]),
};
