import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger } from "../behaviors-helpers.ts";

/** Harnessed Dragon */
export const card: CanonicalCardDefinition = {
  id: "ogn-234-298",
  printings: ["ogn-234-298"],
  behavior: trigger("play", [{ type: "kill", to: target }], [{ ...unit, relation: "enemy" }]),
};
