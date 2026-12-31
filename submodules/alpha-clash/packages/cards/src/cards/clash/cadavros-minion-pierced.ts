//
// Cadavros' Minion, Pierced (ac-ac7-048) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cadavros-minion-pierced.generated.ts";

export const CadavrosMinionPierced = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "When this is sent to Oblivion, your Contender gains three health.",
      trigger: { event: "sentToOblivion" },
      effects: [{ type: "gainHealth", controller: "friendly", amount: 3 }],
    },
    {
      kind: "triggered",
      text:
        "At the end of your turn, you may discard a non-Clash card from your " +
        "hand. If you do, this gets Daunting until the start of your next turn.",
      trigger: { event: "endOfTurn" },
      optional: true,
      effects: [
        {
          // "you may discard a non-Clash card from your hand": the optional
          // gate covers the may; the pick happens now (rule 113.6) and "If
          // you do" binds the Daunting grant to the completed discard.
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["accessory", "action"],
            zones: ["hand"],
          },
          prompt: "Discard a non-Clash card from your hand",
          effects: [
            { type: "discardTarget" },
            {
              type: "gainKeyword",
              target: { type: "self" },
              keyword: "daunting",
              duration: "startOfGrantedNextTurn",
            },
          ],
        },
      ],
    },
  ],
});
