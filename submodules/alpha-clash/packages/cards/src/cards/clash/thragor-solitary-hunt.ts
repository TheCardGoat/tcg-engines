//
// Thragor, Solitary Hunt (ac-ac7-023) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/thragor-solitary-hunt.generated.ts";

export const ThragorSolitaryHunt = defineCard(acPrintedCard, {
  // [Sentinel] is the card's printed role symbol (rules 205.2/904.1d.1); it
  // carries no clash-time enforcement of its own.
  symbols: ["sentinel"],
  abilities: [
    {
      kind: "static",
      text: "While you control no other Clash cards, your Contender gets Brutal 1.",
      condition: {
        type: "cardCount",
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          excludeSelf: true,
        },
        comparison: { operator: "eq", value: 0 },
      },
      grantKeyword: {
        target: { type: "contender", controller: "friendly" },
        keyword: "brutal",
        value: 1,
      },
    },
  ],
});
