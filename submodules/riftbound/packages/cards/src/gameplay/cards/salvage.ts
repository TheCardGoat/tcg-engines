import type { CanonicalCardDefinition } from "../definition.ts";
import { target, draw, spell } from "../behaviors-helpers.ts";

/** Salvage */
export const card: CanonicalCardDefinition = {
  id: "ogn-224-298",
  printings: ["ogn-224-298"],
  behavior: spell([{ type: "kill", to: target }, draw()], [{ kind: "gear", min: 0 }], "action"),
};
