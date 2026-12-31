//
// Alpha Aster, Architect of Alphas (ac-ac6-109) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-architect-of-alphas.generated.ts";

export const AlphaAsterArchitectOfAlphas = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Draw a card. Then discard a card unless you control a [Zenith Prime] Clashground.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "draw", controller: "friendly", amount: 1 },
        {
          type: "conditional",
          condition: {
            type: "cardCount",
            target: {
              type: "card",
              controller: "friendly",
              cardTypes: ["clashground"],
              nameIncludes: "Zenith Prime",
              zones: ["clashground"],
            },
            comparison: { operator: "gte", value: 1 },
          },
          then: [],
          otherwise: [{ type: "discard", controller: "friendly", amount: 1 }],
        },
      ],
    },
    {
      kind: "activated",
      text: "Engage: Discard a Clash card. If you do, target [Alpha symbol] Clash card gets +X/+X until the end of the next clash this turn where X is the discarded card's specific resource cost.",
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "discard",
          controller: "friendly",
          amount: 1,
          cardTypes: ["clash"],
          bind: "discarded",
        },
        {
          type: "modifyStats",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
            chosen: true,
          },
          attack: { type: "boundProperty", binding: "discarded", property: "resourceCostTotal" },
          defense: { type: "boundProperty", binding: "discarded", property: "resourceCostTotal" },
          duration: "endOfNextClashThisTurn",
        },
      ],
    },
  ],
});
