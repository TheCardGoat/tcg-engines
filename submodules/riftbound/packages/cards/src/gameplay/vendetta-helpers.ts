import type { ActivatedAbility, CardBehavior, Cost } from "@tcg/riftbound-types";

export const flow = (cost: Cost): Pick<CardBehavior, "flow"> => ({
  flow: [cost],
});

export const empowerAbility = (cost: Cost): ActivatedAbility => ({
  keyword: "empower",
  cost,
  effects: [{ type: "empower", to: "self" }],
});
