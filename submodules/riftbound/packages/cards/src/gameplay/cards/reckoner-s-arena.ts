import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, trigger } from "../behaviors-helpers.ts";

/** Reckoner's Arena */
export const card: CanonicalCardDefinition = {
  id: "ogn-286-298",
  printings: ["ogn-286-298"],
  behavior: trigger("hold", [
    { type: "activateConquerEffects", to: { all: { kind: "unit", here: true } } },
  ]),
};
