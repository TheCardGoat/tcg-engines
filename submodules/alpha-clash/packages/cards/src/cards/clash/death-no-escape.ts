//
// Death, No Escape (ac-ac7-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-no-escape.generated.ts";

export const DeathNoEscape = defineCard(acPrintedCard, {
  abilities: [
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
      kind: "static",
      text: "This card can't obstruct.",
      obstructBan: { target: { type: "self" } },
    },
  ],
});
