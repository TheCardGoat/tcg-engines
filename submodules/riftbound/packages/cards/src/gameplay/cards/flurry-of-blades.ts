import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, spell, damage } from "../behaviors-helpers.ts";

/** Flurry of Blades */
export const card: CanonicalCardDefinition = {
  id: "ogn-133-298",
  printings: ["ogn-133-298"],
  behavior: spell([{ type: "damage", amount: 1, to: { all: battlefield } }], [], "reaction"),
};
