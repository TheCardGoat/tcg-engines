import type { ActivatedAbility, CardBehavior, Domain, Effect } from "@tcg/riftbound-types";
export const friendly = { kind: "unit", relation: "friendly" } as const;
export const attach = { type: "attach", to: "self", unit: { target: 0 } } as const;
export const equip = (domain: Domain | undefined, energy = 0): ActivatedAbility => ({
  keyword: "equip",
  cost: { energy, power: 1, domains: domain ? [domain] : [] },
  targets: [friendly],
  effects: [attach],
});
export const equipment = (domain: Domain | undefined, quickDraw = false): CardBehavior => ({
  effects: [],
  activated: [equip(domain)],
  ...(quickDraw ? { keywords: { quickDraw: 1 } } : {}),
});
export const gold = (amount = 1): Effect => ({
  type: "token",
  cardId: "sfd-t03",
  amount,
  location: "base",
  exhausted: true,
});
export const goldOffer = (player: "self" | "opponent"): Effect => ({
  type: "choose",
  player,
  options: [
    {
      label: "Play a Gold",
      effects: [
        {
          type: "token",
          cardId: "sfd-t03",
          amount: 1,
          location: "base",
          exhausted: true,
          player,
          remember: player === "opponent" ? "opponentGold" : undefined,
        },
      ],
    },
    { label: "Decline", effects: [] },
  ],
});
export const repeat = (energy: number, power = 0, domains: readonly Domain[] = []) => [
  { cost: { energy, power, domains } },
];
