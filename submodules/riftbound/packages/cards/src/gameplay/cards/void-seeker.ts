import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, draw, spell, damage } from "../behaviors-helpers.ts";

/** Void Seeker */
export const card: CanonicalCardDefinition = {
  id: "ogn-024-298",
  printings: ["ogn-024-298"],
  behavior: spell([{ type: "damage", amount: 4, to: target }, draw()], [battlefield], "action"),
};
