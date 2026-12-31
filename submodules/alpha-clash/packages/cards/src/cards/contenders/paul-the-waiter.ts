import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/paul-the-waiter.generated.ts";

export const PaulTheWaiter = defineCard(acPrintedCard, {
  abilities: [
    { kind: "static", text: "This Contender can obstruct.", canObstructAsContender: true },
    {
      kind: "static",
      healthThreshold: 20,
      text: "With an engaged friendly Clash, cannot be the first attack target.",
      condition: {
        type: "allOf",
        conditions: [
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clash"],
              controller: "friendly",
              cardTypes: ["clash"],
              status: "engaged",
            },
            comparison: { operator: "gte", value: 1 },
          },
          {
            type: "attacksDeclaredThisTurn",
            controller: "opponent",
            comparison: { operator: "eq", value: 0 },
          },
          { type: "activeTurn", owner: "opponent" },
        ],
      },
      attackGuard: { target: { type: "self" }, restrictAffiliations: [] },
    },
    {
      kind: "triggered",
      healthThreshold: 20,
      text: "When obstructing, reveal and draw the top card. Prevent two damage for a non-Trap Accessory, otherwise one.",
      trigger: { event: "obstructDeclared" },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "revealTop",
          count: 1,
          controller: "friendly",
          bind: "tray",
          remainder: "topOfDeck",
        },
        {
          type: "conditional",
          condition: {
            type: "boundCardType",
            binding: "tray",
            cardTypes: ["accessory"],
            subtypes: ["weapon", "relic", "contender-weapon"],
          },
          then: [
            {
              type: "preventNextDamage",
              target: { type: "source" },
              duration: "endOfTurn",
              amount: 2,
              damageType: "any",
            },
          ],
          otherwise: [
            {
              type: "preventNextDamage",
              target: { type: "source" },
              duration: "endOfTurn",
              amount: 1,
              damageType: "any",
            },
          ],
        },
        { type: "draw", controller: "friendly", amount: 1 },
      ],
    },
    {
      kind: "activated",
      text: "At 12 or below engage to attach a Weapon costing up to four to an Alpha Hunter or Rogue.",
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 12 },
      },
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "optionalAttach",
          required: true,
          weapon: {
            type: "card",
            controller: "friendly",
            zones: ["accessory"],
            cardTypes: ["accessory"],
            subtypes: ["weapon"],
            unattached: true,
            costAtMost: 4,
          },
          host: {
            type: "card",
            controller: "friendly",
            zones: ["clash"],
            cardTypes: ["clash"],
            affiliations: ["alpha-hunter", "rogue"],
          },
        },
      ],
    },
  ],
});
