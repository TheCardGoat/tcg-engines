import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, trigger } from "../behaviors-helpers.ts";

/** Warwick, Hunter */
export const card: CanonicalCardDefinition = {
  id: "ogn-159-298",
  printings: ["ogn-159-298"],
  behavior: {
    ...trigger("attack", [
      { type: "kill", to: { all: { ...unit, relation: "enemy", here: true, damaged: true } } },
    ]),
    entersReady: true,
  },
};
