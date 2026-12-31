import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, draw, spell } from "../behaviors-helpers.ts";

/** Stupefy */
export const card: CanonicalCardDefinition = {
  id: "ogn-095-298",
  printings: ["ogn-095-298"],
  behavior: spell(
    [{ type: "modify", amount: -1, minimum: 1, to: target }, draw()],
    [unit],
    "reaction",
  ),
};
