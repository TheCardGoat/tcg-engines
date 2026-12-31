import type { CanonicalCardDefinition } from "../definition.ts";
import { spell } from "../behaviors-helpers.ts";

/** Blind Fury */
export const card: CanonicalCardDefinition = {
  id: "ogn-025-298",
  printings: ["ogn-025-298"],
  behavior: spell(
    [
      {
        type: "inspectDeck",
        player: "opponent",
        inspector: "self",
        amount: 1,
        reveal: true,
        remainder: "rest",
        select: { key: "selected", destination: "banished" },
      },
      { type: "playCard", to: { selected: "selected" }, ignoreCost: "base" },
      { type: "recycleCards", to: { selected: "rest" } },
    ],
    [],
    "action",
  ),
};
