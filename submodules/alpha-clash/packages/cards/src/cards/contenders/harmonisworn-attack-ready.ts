import { SYNTHORIAN } from "../../authoring/tokens.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/harmonisworn-attack-ready.generated.ts";

export const HarmoniswornAttackReady = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  otherFaceId: "ac-ac8-108",
  startingFaceId: "ac-ac8-108",
  abilities: [
    {
      kind: "triggered",
      trigger: { event: "contenderDamaged" },
      healthThreshold: 25,
      optional: true,
      text: "When this takes damage, you may flip it.",
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
    {
      kind: "static",
      healthThreshold: 25,
      text: "Each turn your first Graft may cost one colored resource less. If reduced, Temper the Grafted card.",
      graftReduction: { color: "any", amount: 1, firstAndTemper: true },
    },
    {
      kind: "triggered",
      trigger: { event: "attackDeclared" },
      condition: { type: "isAttacker" },
      healthThreshold: 25,
      text: "Attack: You may send a Synthorian to Oblivion for +1/+0 this turn.",
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "friendly",
            cardTypes: ["clash"],
            exactNames: ["Synthorian"],
          },
          min: 0,
          max: 1,
          moveRequirement: "sendOblivion",
          then: [
            { type: "sendToOblivion", target: { type: "selected" } },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 1 },
              then: [
                {
                  type: "modifyStats",
                  target: { type: "self" },
                  attack: 1,
                  defense: 0,
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
    {
      kind: "triggered",
      trigger: { event: "dealtClashDamageToContender" },
      healthThreshold: 25,
      text: "Challenge: Create a Synthorian.",
      effects: [{ type: "createTokens", token: SYNTHORIAN, amount: 1 }],
    },
    {
      kind: "static",
      healthThreshold: 12,
      text: "Friendly Synthorian tokens get +1/+0.",
      statMod: {
        target: {
          type: "card",
          zones: ["clash"],
          controller: "friendly",
          cardTypes: ["clash"],
          tokenOnly: true,
          exactNames: ["Synthorian"],
        },
        attack: 1,
        defense: 0,
      },
    },
  ],
});
