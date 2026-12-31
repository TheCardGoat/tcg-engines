import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/magnate-s-gamma-vice.generated.ts";
export const MagnateSGammaVice = defineCard(acPrintedCard, {
  effects: [
    {
      type: "grantAbility",
      target: {
        type: "card",
        controller: "friendly",
        cardTypes: ["clash"],
        zones: ["clash"],
        nameIncludes: "Magnate",
        chosen: true,
      },
      duration: "endOfTurn",
      ability: {
        kind: "triggered",
        text: "If this card deals clash damage to a Contender, that Contender's controller reveals their hand. You may choose a non-Clash Buff card from it. If you do, banish that card.",
        trigger: { event: "dealtClashDamageToContender" },
        effects: [
          { type: "revealHand", target: { type: "eventCard", zones: ["contender"] } },
          {
            type: "selectCards",
            target: {
              type: "card",
              controllerOfEventCard: true,
              zones: ["hand"],
              excludeSubtypes: ["clash-buff"],
            },
            min: 0,
            max: 1,
            moveRequirement: "banished",
            then: [{ type: "banish", target: { type: "selected", zones: ["hand"] } }],
          },
        ],
      },
    },
  ],
});
