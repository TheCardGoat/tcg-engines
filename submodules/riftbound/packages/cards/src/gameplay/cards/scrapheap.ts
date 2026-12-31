import type { CanonicalCardDefinition } from "../definition.ts";
import type { Trigger } from "@tcg/riftbound-types";
import { draw } from "../behaviors-helpers.ts";

/** Scrapheap */
export const card: CanonicalCardDefinition = {
  id: "ogn-182-298",
  printings: ["ogn-182-298"],
  behavior: {
    effects: [],
    triggers: (["play", "discard", "death"] as const).map(
      (event): Trigger => ({
        event,
        effects: [draw()],
      }),
    ),
  },
};
