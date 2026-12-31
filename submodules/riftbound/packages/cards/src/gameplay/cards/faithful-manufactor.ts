import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Faithful Manufactor */
export const card: CanonicalCardDefinition = {
  id: "ogn-211-298",
  printings: ["ogn-211-298"],
  behavior: trigger("play", [
    { type: "token", cardId: "ogn-271-298", amount: 1, location: "here" },
  ]),
};
