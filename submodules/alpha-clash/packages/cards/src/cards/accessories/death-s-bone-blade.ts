//
// Death's Bone Blade (ac-sotv-046) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/death-s-bone-blade.generated.ts";

export const DeathSBoneBlade = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  attachRestriction: {
    text: "Only Death.",
    host: { type: "card", zones: ["contender"], characterName: "Death" },
  },
  conditionalAttachCost: {
    reduction: {
      color: "black",
      distinctNames: true,
      target: { type: "card", zones: ["oblivion"], controller: "friendly", characterName: "Death" },
    },
  },
  abilities: [
    {
      kind: "static",
      condition: { type: "selfAttached" },
      text: "Give the host +0/+1 and an Attack trigger.",
      statMod: { target: { type: "self" }, defense: 1 },
      grantAbility: {
        target: { type: "self" },
        ability: {
          kind: "triggered",
          text: "Defeat a friendly Clash card to gain its attack for this Clash and its keywords this turn.",
          trigger: { event: "attackDeclared" },
          effects: [
            {
              type: "selectCards",
              target: {
                type: "card",
                zones: ["clash"],
                controller: "friendly",
                cardTypes: ["clash"],
              },
              min: 1,
              max: 1,
              then: [
                {
                  type: "defeat",
                  target: { type: "selected" },
                  inherit: { attack: "endOfClash", keywords: "endOfTurn" },
                },
              ],
            },
          ],
        },
      },
    },
  ],
});
