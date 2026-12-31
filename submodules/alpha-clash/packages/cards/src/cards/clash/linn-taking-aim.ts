//
// LINN, Taking Aim (ac-ac4-101) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/linn-taking-aim.generated.ts";

export const LinnTakingAim = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Put one Bounty Counter on target Clash card you don't control.",
      trigger: {
        event: "obstructDeclared",
      },
      condition: { type: "isObstructor" },
      effects: [
        {
          type: "addCounters",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
          counter: "bounty",
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "This card gets +1/+1 for each Bounty Counter among Clash cards you don't control.",
      statMod: {
        target: {
          type: "self",
        },
        attack: {
          type: "count",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            hasCounter: "bounty",
          },
        },
        defense: {
          type: "count",
          target: {
            type: "card",
            controller: "opponent",
            cardTypes: ["clash"],
            hasCounter: "bounty",
          },
        },
      },
    },
  ],
});
