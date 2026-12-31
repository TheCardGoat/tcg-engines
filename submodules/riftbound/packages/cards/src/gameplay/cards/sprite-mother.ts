import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Sprite Mother */
export const card: CanonicalCardDefinition = {
  id: "ogn-106-298",
  printings: ["ogn-106-298"],
  behavior: trigger("play", [
    { type: "token", cardId: "ogn-274-298", amount: 1, location: "here", ready: true },
  ]),
};
