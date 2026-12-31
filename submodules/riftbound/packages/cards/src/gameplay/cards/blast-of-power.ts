import type { CanonicalCardDefinition } from "../definition.ts";
import { battlefield, target, spell } from "../behaviors-helpers.ts";

/** Blast of Power */
export const card: CanonicalCardDefinition = {
  id: "ogs-012-024",
  printings: ["ogs-012-024"],
  behavior: spell([{ type: "kill", to: target }], [battlefield], "action"),
};
