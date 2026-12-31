import type { CardBehavior, Effect, TargetSpec, Trigger } from "@tcg/riftbound-types";
export const unit: TargetSpec = { kind: "unit" };
export const friendly: TargetSpec = { kind: "unit", relation: "friendly" };
export const battlefield: TargetSpec = { kind: "unit", battlefield: true };
export const target = { target: 0 } as const;
export const draw = (amount = 1): Effect => ({ type: "draw", amount });
export const channel = (amount = 1): Effect => ({
  type: "channel",
  amount,
  exhausted: true,
  drawIfShort: 1,
});
export const spell = (
  effects: Effect[],
  targets: TargetSpec[] = [],
  timing: CardBehavior["timing"] = "normal",
): CardBehavior => ({ effects, targets, timing });
export const trigger = (
  event: Trigger["event"],
  effects: Effect[],
  targets: TargetSpec[] = [],
): CardBehavior => ({ effects: [], triggers: [{ event, effects, targets }] });
export const deathknell = (effects: Effect[]): CardBehavior => ({
  effects: [],
  triggers: [{ event: "death", deathknell: true, effects }],
});
export const keywords = (value: CardBehavior["keywords"]): CardBehavior => ({
  effects: [],
  keywords: value,
});
export const damage = (amount: number): CardBehavior =>
  spell([{ type: "damage", amount, to: target }], [battlefield], "action");
export const seal = (
  power: "fury" | "calm" | "mind" | "body" | "chaos" | "order",
): CardBehavior => ({
  effects: [],
  activated: [{ timing: "reaction", exhaust: true, effects: [{ type: "add", power }] }],
});

/** Each player's complete instruction executes in turn order (Core Rules 303.2). */
export const eachSacrifices = (kind: "unit" | "gear"): Effect[] => {
  const act = (player: "self" | "opponent"): Effect[] => [
    {
      type: "selectCards",
      key: "sacrifice",
      player,
      from: { board: { kind, relation: "friendly" } },
      max: 1,
    },
    { type: "kill", player, to: { selected: "sacrifice" } },
  ];
  return [
    {
      type: "if",
      condition: "opponentsTurn",
      effects: [...act("opponent"), ...act("self")],
      otherwise: [...act("self"), ...act("opponent")],
    },
  ];
};

/** Each player preserves any public objects they choose; hand choices stay private. */
export const judgmentChoices = (player: "self" | "opponent"): Effect[] => [
  ...(["unit", "gear", "rune"] as const).map(
    (kind): Effect => ({
      type: "selectCards",
      key: `${player}:${kind}`,
      player,
      from: { board: { kind } },
      min: 2,
      max: 2,
    }),
  ),
  { type: "selectCards", key: `${player}:hand`, player, from: { hand: player }, min: 2, max: 2 },
];
