//
// War, Havoc's Arrival (ac-ac4-132) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-havoc-s-arrival.generated.ts";

export const WarHavocSArrival = defineCard(acPrintedCard, {
  keywords: ["observant"],
  abilities: [
    {
      kind: "unparsed",
      text: "Observant",
    },
    {
      kind: "triggered",
      text: "Send target Clash card to Oblivion.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "unparsed",
      text: "You may send X War Minion Clash tokens you control to Oblivion. Then deal X damage to target Clash card where X is equal to the number of War Minion Clash tokens that were sent to Oblivion this way.",
    },
  ],
});
