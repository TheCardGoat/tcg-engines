import type { CardBehavior, Effect } from "@tcg/riftbound-types";

export const xp = (amount = 1): Effect => ({ type: "gainXp", amount });
export const hunt = (amount = 1): CardBehavior => ({ effects: [], keywords: { hunt: amount } });
export const spendToBuff: CardBehavior = {
  ...hunt(),
  activated: [{ xpCost: 2, effects: [{ type: "buff", to: "self" }] }],
};
export const conscript: readonly Effect[] = [
  { type: "takeControl", to: { target: 0 }, remember: "conscripted" },
  { type: "exhaust", to: { selected: "conscripted" } },
  { type: "recall", to: { selected: "conscripted" } },
];
export const sacrifice = (player: "self" | "opponent"): Effect[] => [
  {
    type: "selectCards",
    key: `sacrifice:${player}`,
    player,
    from: { board: { kind: "unit", relation: "friendly" } },
    max: 1,
  },
  { type: "kill", player, to: { selected: `sacrifice:${player}` } },
];
export const repeatTwo = [{ cost: { energy: 2, power: 0, domains: [] } }];
export const sprite = (
  location: "base" | "here" | "choose" | "moveOrigin",
  amount = 1,
): Effect => ({
  type: "token",
  cardId: "unl-t07",
  amount,
  location,
  ready: true,
});
export const inspectUnit: Effect = {
  type: "inspectDeck",
  amount: 3,
  remainder: "unitLook",
  select: { kind: "unit", optional: true, destination: "draw", reveal: true },
};
