import type { AcAbility, AcColor, AcCondition, AcTarget } from "@tcg/alpha-clash-types";
export const enemyAccessories = {
  type: "card",
  zones: ["clash", "accessory"],
  cardTypes: ["accessory"],
  controller: "opponent",
} as const satisfies AcTarget;
export const ourAccessories = { ...enemyAccessories, controller: "friendly" } as const;
export const outnumbered = {
  type: "compareCounts",
  left: ourAccessories,
  right: enemyAccessories,
  operator: "lt",
} as const satisfies AcCondition;
export const theirRelics = { ...enemyAccessories, subtypes: ["relic"] } as const;
export const ourRelics = { ...ourAccessories, subtypes: ["relic"] } as const;

/** AC8's ten Bound Relics offer exactly their two printed pips. */
export function clashgroundRelic(first: AcColor, second: AcColor): readonly AcAbility[] {
  return [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card.",
      trigger: { event: "enterPlay" },
      effects: [{ type: "draw", controller: "friendly", amount: 1 }],
    },
    {
      kind: "activated",
      text: `Engage and send this to Oblivion to reduce the next Clashground's cost by one ${first} or ${second} pip.`,
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        { type: "sendToOblivion", target: { type: "self" } },
        {
          type: "conditional",
          condition: { type: "movedCountAtLeast", value: 1 },
          then: [
            {
              type: "chooseOne",
              prompt: "Which pip costs less?",
              options: [first, second].map((color) => ({
                label: color.charAt(0).toUpperCase() + color.slice(1),
                effects: [
                  {
                    type: "nextCostReduction" as const,
                    controller: "friendly" as const,
                    cardTypes: ["clashground" as const],
                    amount: 1,
                    color,
                    untilEndOfTurn: true,
                  },
                ],
              })),
            },
          ],
        },
      ],
    },
  ];
}

export const fewerCardsInHand = {
  type: "compareCounts",
  left: { type: "card", zones: ["hand"], controller: "friendly" },
  right: { type: "card", zones: ["hand"], controller: "opponent" },
  operator: "lt",
} as const satisfies AcCondition;

/** Bound cycle (AC7). Check the Contender role at entry and when resolving. */
export function drawWithContenderRole(role: "savior" | "destroyer"): AcAbility {
  return {
    kind: "triggered",
    text: `You may draw a card if your Contender is a ${role}.`,
    trigger: { event: "enterPlay" },
    optional: true,
    condition: {
      type: "cardCount",
      target: { type: "card", zones: ["contender"], controller: "friendly", symbols: [role] },
      comparison: { operator: "gte", value: 1 },
    },
    recheckConditionOnResolution: true,
    effects: [{ type: "draw", controller: "friendly", amount: 1 }],
  };
}
