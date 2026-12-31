//
// Death, Devourer of Souls (ac-ac2-008) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-devourer-of-souls.generated.ts";

export const DeathDevourerOfSouls = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: You may send any number of Clash cards you control to Oblivion. If you do, this card gets +2/+0 until end of turn for each Clash card sent to Oblivion this way. If two or more Clash cards were sent to Oblivion by this effect, this card also gets Breakthrough until end of turn.",
      trigger: {
        event: "attackDeclared",
      },
      optional: true,
      effects: [
        {
          type: "chooseCount",
          controller: "friendly",
          max: {
            type: "count",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clash"],
              zones: ["clash"],
            },
          },
          prompt: "Send any number of Clash cards you control to Oblivion",
          then: [
            {
              type: "sendToOblivion",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                zones: ["clash"],
              },
              amount: { type: "chosenCount" },
            },
            {
              type: "modifyStats",
              target: { type: "self" },
              attack: { type: "movedCount", times: 2 },
              duration: "endOfTurn",
            },
            {
              type: "conditional",
              condition: { type: "movedCountAtLeast", value: 2 },
              then: [
                {
                  type: "gainKeyword",
                  target: { type: "self" },
                  keyword: "breakthrough",
                  duration: "endOfTurn",
                },
              ],
            },
          ],
        },
      ],
    },
  ],
});
