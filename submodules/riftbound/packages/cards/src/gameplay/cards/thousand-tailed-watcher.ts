import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, trigger, keywords } from "../behaviors-helpers.ts";

/** Thousand-Tailed Watcher */
export const card: CanonicalCardDefinition = {
  id: "ogn-116-298",
  printings: ["ogn-116-298"],
  behavior: {
    ...trigger("play", [
      { type: "modify", amount: -3, minimum: 1, to: { all: { ...unit, relation: "enemy" } } },
    ]),
    keywords: { accelerate: 1 },
  },
};
