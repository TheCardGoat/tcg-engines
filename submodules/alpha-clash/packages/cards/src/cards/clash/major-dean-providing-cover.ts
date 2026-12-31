//
// Major Dean, Providing Cover (ac-ac4-015) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/major-dean-providing-cover.generated.ts";

export const MajorDeanProvidingCover = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Other [Alpha Hunter symbol] Clash cards you control get +1/+0 until end of turn.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Other [Alpha Hunter symbol] Clash cards you control get +0/+1 until end of turn.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            chosen: true,
          },
          attack: 0,
          defense: 1,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
