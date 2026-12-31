import type { CanonicalCardDefinition } from "../definition.ts";
import { trigger } from "../behaviors-helpers.ts";

/** Mindsplitter */
export const card: CanonicalCardDefinition = {
  id: "ogn-192-298",
  printings: ["ogn-192-298"],
  behavior: trigger("play", [
    { type: "selectCards", key: "discarded", from: { hand: "opponent", reveal: true }, max: 1 },
    { type: "discardCards", to: { selected: "discarded" } },
  ]),
};
