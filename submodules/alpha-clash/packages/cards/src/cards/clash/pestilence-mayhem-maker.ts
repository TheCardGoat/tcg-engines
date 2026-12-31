//
// Pestilence, Mayhem Maker (ac-ac2-034) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/pestilence-mayhem-maker.generated.ts";

export const PestilenceMayhemMaker = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Target Contender or Clash card gets -1/-1 until end of turn, then you draw one card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "effectGroup",
          effects: [
            {
              type: "modifyStats",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["contender", "clash"],
                chosen: true,
              },
              attack: -1,
              defense: -1,
              duration: "endOfTurn",
            },
            {
              type: "draw",
              controller: "friendly",
              amount: 1,
            },
          ],
        },
      ],
    },
  ],
});
