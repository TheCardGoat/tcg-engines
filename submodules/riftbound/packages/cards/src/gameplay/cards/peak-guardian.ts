import type { CanonicalCardDefinition } from "../definition.ts";
import { friendly, battlefield, trigger } from "../behaviors-helpers.ts";

/** Peak Guardian */
export const card: CanonicalCardDefinition = {
  id: "ogn-223-298",
  printings: ["ogn-223-298"],
  behavior: trigger("play", [
    { type: "buff", to: "self" },
    { type: "buff", to: { all: { ...friendly, here: true, battlefield: true, other: true } } },
  ]),
};
