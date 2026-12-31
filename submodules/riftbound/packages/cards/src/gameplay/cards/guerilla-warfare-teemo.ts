import type { CanonicalCardDefinition } from "../definition.ts";
import { target, spell } from "../behaviors-helpers.ts";

/** Guerilla Warfare, Teemo */
export const card: CanonicalCardDefinition = {
  id: "ogn-264-298",
  printings: ["ogn-264-298"],
  behavior: spell(
    [{ type: "return", to: target }, { type: "freeHide" }],
    [{ kind: "card", zone: "trash", owner: "self", keyword: "hidden", min: 0, max: 2 }],
  ),
};
