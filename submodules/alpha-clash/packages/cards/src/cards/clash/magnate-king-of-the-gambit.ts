//
// Magnate, King of the Gambit (ac-ac3-137) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-king-of-the-gambit.generated.ts";

export const MagnateKingOfTheGambit = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: Each player discards one card.",
      trigger: { event: "attackDeclared" },
      effects: [{ type: "discard", controller: "any", amount: 1 }],
    },
    {
      kind: "static",
      text: "This card gets +1/+1 for each other [Magnate] in your Clash Zone and in your Oblivion.",
      statMod: {
        target: { type: "self" },
        attack: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Magnate",
            zones: ["clash", "oblivion"],
            excludeSelf: true,
          },
        },
        defense: {
          type: "count",
          times: 1,
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Magnate",
            zones: ["clash", "oblivion"],
            excludeSelf: true,
          },
        },
      },
    },
    {
      kind: "triggered",
      text: "When this card deals clash damage to a player's Contender, that player must send all Clash cards they control to Oblivion. Then send this card to Oblivion.",
      trigger: { event: "dealtClashDamageToContender" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controllerOfEventCard: true,
            cardTypes: ["clash"],
            zones: ["clash"],
          },
        },
        { type: "sendToOblivion", target: { type: "self" } },
      ],
    },

    {
      kind: "static",
      text: "If this card's attack power is ten or more, this card gets Breakthrough.",
      condition: { type: "selfStatAtLeast", stat: "attack", value: 10 },
      grantKeyword: { target: { type: "self" }, keyword: "breakthrough" },
    },
  ],
});
