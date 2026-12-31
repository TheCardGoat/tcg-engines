import type { CanonicalCardDefinition } from "../definition.ts";
import { draw, spell } from "../behaviors-helpers.ts";

/** Confront */
export const card: CanonicalCardDefinition = {
  id: "ogn-129-298",
  printings: ["ogn-129-298"],
  behavior: spell([{ type: "enterReady" }, draw()], [], "action"),
};
