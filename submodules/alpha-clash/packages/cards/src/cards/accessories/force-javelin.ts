//
// Force Javelin (ac-ac5-144) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { warOnly, detachJavelin } from "../../authoring/war.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/force-javelin.generated.ts";

export const ForceJavelin = defineCard(acPrintedCard, {
  attachRestriction: warOnly,
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Attached War gets +0/+1 and an Attack trigger to detach this.",
      statMod: { target: { type: "self" }, defense: 1, attack: 0 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Attack. You may detach Force Javelin to engage target Clash card. War Minions then get +1/+0 this turn.",
          trigger: { event: "attackDeclared" },
          optional: true,
          effects: [
            detachJavelin([
              {
                type: "engage",
                target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
              },
              {
                type: "modifyStats",
                target: {
                  type: "card",
                  zones: ["clash"],
                  cardTypes: ["clash"],
                  tokenOnly: true,
                  exactNames: ["War Minion"],
                },
                attack: 1,
                defense: 0,
                duration: "endOfTurn",
              },
            ]),
          ],
        },
      },
    },
  ],
});
