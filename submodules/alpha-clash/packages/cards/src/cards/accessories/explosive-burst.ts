import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/explosive-burst.generated.ts";

export const ExplosiveBurst = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["destroyer"], affiliations: ["alpha"] }],
  abilities: [
    {
      kind: "static",
      text: "You may only play one Explosive Burst per turn.",
      playLimit: { controller: "friendly", names: [acPrintedCard.name], amount: 1 },
    },
    {
      kind: "triggered",
      text: "Conquer: You may reveal this from hand and play it.",
      trigger: { event: "attackDeclared" },
      observer: { controller: "friendly", cardTypes: ["clash"] },
      condition: {
        type: "allOf",
        conditions: [
          { type: "selfInZone", zone: "hand" },
          {
            type: "cardCount",
            target: {
              type: "card",
              zones: ["clashground"],
              controller: "friendly",
              cardTypes: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          {
            type: "playedNameThisTurn",
            name: acPrintedCard.name,
            comparison: { operator: "eq", value: 0 },
          },
        ],
      },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "playSourceFromHand",
          afterEnter: [
            {
              type: "attach",
              weapon: { type: "source", zones: ["accessory"] },
              host: { type: "card", zones: ["clash"], cardTypes: ["clash"], attacking: true },
            },
            {
              type: "optional",
              prompt: "Temper Explosive Burst?",
              effects: [
                {
                  type: "addCounters",
                  target: { type: "source", zones: ["accessory", "clash"] },
                  counter: "temper",
                  amount: 1,
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Attached card gets +3/+0.",
      condition: { type: "selfAttached" },
      statMod: { target: { type: "self" }, attack: 3 },
    },
    {
      kind: "triggered",
      text: "Detach this when the attached card deals damage during a clash.",
      trigger: { event: "hostDealtDamageDuringClash" },
      effects: [{ type: "detach", target: { type: "source" } }],
    },
  ],
});
