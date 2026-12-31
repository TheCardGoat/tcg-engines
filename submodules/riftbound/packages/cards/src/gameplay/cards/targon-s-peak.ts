import type { CanonicalCardDefinition } from "../definition.ts";
import { target, trigger } from "../behaviors-helpers.ts";

/** Targon's Peak */
export const card: CanonicalCardDefinition = {
  id: "ogn-289-298",
  printings: ["ogn-289-298"],
  behavior: trigger("conquer", [
    {
      type: "delay",
      event: "end",
      ability: {
        targets: [{ kind: "rune", min: 0, max: 2 }],
        effects: [{ type: "ready", to: target }],
      },
    },
  ]),
};
