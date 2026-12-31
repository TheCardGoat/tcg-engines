//
// Khagan, Smashing Through (ac-ac4-041) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/khagan-smashing-through.generated.ts";

export const KhaganSmashingThrough = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "If you control two or more Contender Weapons, this card gets Breakthrough.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["accessory", "clash"],
          cardTypes: ["accessory"],
          subtypes: ["contender-weapon"],
        },
        comparison: { operator: "gte", value: 2 },
      },
      grantKeyword: { target: { type: "source" }, keyword: "breakthrough" },
    },
    {
      kind: "static",
      text: "If you control two or more attached Contender Weapons, other [Khagan] Clash cards you control get Breakthrough.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["accessory", "clash"],
          cardTypes: ["accessory"],
          subtypes: ["contender-weapon"],
          attached: true,
        },
        comparison: { operator: "gte", value: 2 },
      },
      grantKeyword: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          nameIncludes: "Khagan",
          excludeSelf: true,
        },
        keyword: "breakthrough",
      },
    },
  ],
});
