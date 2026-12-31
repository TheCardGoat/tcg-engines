import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Altar to Unity */
export const card: CanonicalCardDefinition = {
  id: "ogn-275-298",
  printings: ["ogn-275-298"],
  behavior: trigger("hold", [
    { type: "token", cardId: "ogn-271-298", amount: 1, location: "base" },
  ]),
};
