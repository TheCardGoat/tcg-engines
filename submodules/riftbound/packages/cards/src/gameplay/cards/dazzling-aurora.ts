import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, trigger } from "../behaviors-helpers.ts";

/** Dazzling Aurora */
export const card: CanonicalCardDefinition = {
  id: "ogn-160-298",
  printings: ["ogn-160-298"],
  behavior: trigger("end", [
    {
      type: "inspectDeck",
      amount: "untilUnit",
      reveal: true,
      remainder: "rest",
      select: { key: "selected", kind: "unit", destination: "banished" },
    },
    { type: "playCard", to: { selected: "selected" }, ignoreCost: "base" },
    { type: "recycleCards", to: { selected: "rest" } },
  ]),
};
