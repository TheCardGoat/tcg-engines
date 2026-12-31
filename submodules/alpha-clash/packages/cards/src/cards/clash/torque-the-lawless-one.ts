//
// Torque, the Lawless One (ac-ac2-106) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/torque-the-lawless-one.generated.ts";

export const TorqueTheLawlessOne = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "When this card would be dealt Clash damage, you may pay RR. If you do, prevent that damage and up to one other friendly Torque gains +2/+2 and Breakthrough until end of turn.",
      paidDamagePrevention: {
        target: { type: "self" },
        damageType: "clash",
        cost: { total: 2, pips: { red: 2 } },
        effects: [
          {
            type: "selectCards",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
              nameIncludes: "Torque",
              excludeSelf: true,
            },
            targeted: true,
            min: 0,
            max: 1,
            then: [
              {
                type: "modifyStats",
                target: { type: "selected" },
                attack: 2,
                defense: 2,
                duration: "endOfTurn",
              },
              {
                type: "gainKeyword",
                target: { type: "selected" },
                keyword: "breakthrough",
                duration: "endOfTurn",
              },
            ],
          },
        ],
      },
    },
    {
      kind: "triggered",
      text: "Deal two damage to target Contender or Clash card.",
      trigger: {
        event: "victory",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash", "contender"],
            chosen: true,
          },
          amount: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
