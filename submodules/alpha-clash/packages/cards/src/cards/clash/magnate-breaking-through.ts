import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate-breaking-through.generated.ts";
export const MagnateBreakingThrough = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "While you control a Clashground, this card gets Breakthrough.",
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
      grantKeyword: { target: { type: "self" }, keyword: "breakthrough" },
    },
    {
      kind: "triggered",
      text: "When this card deals Clash damage to a Contender, you may put target [Magnate] Clash card in your Oblivion on top of your deck.",
      trigger: { event: "dealtClashDamageToContender" },
      optional: true,
      effects: [
        {
          type: "chooseTarget",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Magnate",
            zones: ["oblivion"],
            chosen: true,
          },
          effects: [
            {
              type: "returnToDeckTop",
              target: {
                type: "card",
                controller: "friendly",
                cardTypes: ["clash"],
                nameIncludes: "Magnate",
                zones: ["oblivion"],
                chosen: true,
              },
            },
          ],
        },
      ],
    },
    {
      kind: "activated",
      text: "During your Primary Phase, if target opponent controls more resources than you and this card did not enter play this turn, you may engage this card or pay GGG. If you do, put a [Magnate] Clash card with an initial resource cost of eight or less from your hand into play. Then put this card into your Oblivion.",
      notTheTurnItEntered: true,
      condition: {
        type: "compareResourceCounts",
        controller: "opponent",
        comparedTo: "friendly",
        operator: "gt",
      },
      cost: { kind: "engage", target: { type: "self" } },
      alternateCosts: [{ kind: "resources", cost: { total: 3, pips: { green: 3 } } }],
      effects: [
        {
          type: "bindTarget",
          binding: "opponent",
          target: { type: "player", controller: "opponent", chosen: true },
        },
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Magnate",
            zones: ["hand"],
            costAtMost: 8,
          },
          min: 1,
          max: 1,
          moveRequirement: "clash",
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["hand"] },
              destination: "clash",
            },
          ],
        },
        { type: "sendToOblivion", target: { type: "self" } },
      ],
    },
  ],
});
