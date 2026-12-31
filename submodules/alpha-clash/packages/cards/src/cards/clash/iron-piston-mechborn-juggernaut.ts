//
// Iron Piston, Mechborn Juggernaut (ac-ac6-016) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/iron-piston-mechborn-juggernaut.generated.ts";

export const IronPistonMechbornJuggernaut = defineCard(acPrintedCard, {
  keywords: ["exclusive"],
  abilities: [
    {
      kind: "static",
      text: "Magnitude 15: This card gets +2/+2 and Torment.",
      condition: {
        type: "magnitudeAtLeast",
        value: 15,
      },
      statMod: {
        target: {
          type: "self",
        },
        attack: 2,
        defense: 2,
      },
      grantKeyword: {
        target: {
          type: "self",
        },
        keyword: "torment",
      },
    },
    {
      kind: "triggered",
      text: "You may diminish three cards. If you do, this card gets Breakthrough until end of turn.",
      trigger: {
        event: "attackDeclared",
      },
      condition: {
        type: "isAttacker",
      },
      effects: [
        {
          type: "diminish",
          controller: "friendly",
          amount: 3,
        },
        {
          type: "gainKeyword",
          target: {
            type: "self",
          },
          keyword: "breakthrough",
          duration: "endOfClash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Draw a card.",
      trigger: {
        event: "diminished",
      },
      effects: [
        {
          type: "draw",
          controller: "friendly",
          amount: 1,
        },
      ],
    },
  ],
});
