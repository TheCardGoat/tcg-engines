import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/magnate.generated.ts";
export const Magnate = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Attack: You may put a [Magnate] Clash card with an initial resource cost less than or equal to the number of resources you control from your Oblivion on top of your deck.",
      trigger: { event: "attackDeclared" },
      optional: true,
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Magnate",
            zones: ["oblivion"],
            costAtMostResourceCount: "friendly",
          },
          min: 1,
          max: 1,
          then: [
            {
              type: "tutor",
              controller: "friendly",
              target: { type: "selected", zones: ["oblivion"] },
              destination: "topOfDeck",
            },
          ],
        },
      ],
    },
    {
      kind: "activated",
      text: "During your Primary Phase, if this card did not enter play this turn, you may engage this card or pay GGG. If you do, put a [Magnate] Clash card with an initial resource cost of six or less from your hand into play. Then put this card into your Oblivion.",
      notTheTurnItEntered: true,
      cost: { kind: "engage", target: { type: "self" } },
      alternateCosts: [{ kind: "resources", cost: { total: 3, pips: { green: 3 } } }],
      effects: [
        {
          type: "selectCards",
          target: {
            type: "card",
            controller: "friendly",
            cardTypes: ["clash"],
            nameIncludes: "Magnate",
            zones: ["hand"],
            costAtMost: 6,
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
