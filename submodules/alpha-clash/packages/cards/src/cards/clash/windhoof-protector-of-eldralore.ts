//
// Windhoof, Protector of Eldralore (ac-ac7-091) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/windhoof-protector-of-eldralore.generated.ts";

export const WindhoofProtectorOfEldralore = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While you control a Clashground, this gets Interception.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clashground"],
          zones: ["clashground"],
        },
        comparison: { operator: "gte", value: 1 },
      },
      grantKeyword: {
        target: { type: "self" },
        keyword: "interception",
      },
    },
    {
      kind: "static",
      text: "While your Contender has a Weapon attached, this gets +1/+0.",
      condition: {
        type: "contenderHasAttachedWeapon",
        controller: "friendly",
      },
      statMod: {
        target: { type: "self" },
        attack: 1,
        defense: 0,
      },
    },
  ],
});
