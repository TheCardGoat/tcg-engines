import type { CanonicalCardDefinition } from "../definition.ts";
import { target, trigger } from "../behaviors-helpers.ts";

/** Dark Child, Starter */
export const card: CanonicalCardDefinition = {
  id: "ogs-017-024",
  printings: ["ogs-017-024"],
  behavior: trigger("end", [{ type: "ready", to: target }], [{ kind: "rune", min: 0, max: 2 }]),
};
