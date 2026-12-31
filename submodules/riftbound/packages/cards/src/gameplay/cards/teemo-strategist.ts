import type { CanonicalCardDefinition } from "../definition.ts";
import { unit, target, trigger, keywords, damage } from "../behaviors-helpers.ts";

/** Teemo, Strategist */
export const card: CanonicalCardDefinition = {
  id: "ogn-121-298",
  printings: ["ogn-121-298", "ogn-121a-298", "sfd-230-221", "sfd-230-star-221"],
  behavior: {
    ...trigger(
      "defend",
      [
        { type: "inspectDeck", amount: 5, reveal: true, remember: "revealed", remainder: "rest" },
        {
          type: "damage",
          to: target,
          amount: { inspectedCount: { key: "revealed", keyword: "hidden" } },
        },
        { type: "recycleCards", to: { selected: "rest" } },
      ],
      [{ ...unit, relation: "enemy", here: true }],
    ),
    keywords: { hidden: 1 },
  },
};
