import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/shadowlight-bright-beacon.generated.ts";
export const ShadowlightBrightBeacon = defineCard(acPrintedCard, {
  otherFaceId: "ac-ac4-002",
  startingFaceId: "ac-ac4-060",
  abilities: [
    {
      kind: "activated",
      text: "25: During your Primary Phase, pay B to flip.",
      phase: "primary",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 25 },
      },
      cost: { kind: "resources", cost: { total: 1, pips: { black: 1 } } },
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
    {
      kind: "triggered",
      text: "25: When you flip to this side, switch target Clash card's attack and defense until end of turn.",
      healthThreshold: 25,
      trigger: { event: "contenderFlipped" },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", controller: "any", cardTypes: ["clash"], zones: ["clash"] },
          effects: [
            {
              type: "switchStats",
              target: {
                type: "card",
                controller: "any",
                cardTypes: ["clash"],
                zones: ["clash"],
                chosen: true,
              },
              duration: "endOfTurn",
            },
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "25: Friendly Shadowlight Clash cards require the attacker to pay one resource to attack them.",
      healthThreshold: 25,
      attackTargetCost: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          zones: ["clash"],
          nameIncludes: "Shadowlight",
        },
        amount: 1,
      },
    },
    {
      kind: "activated",
      text: "15: Once per turn, during your Primary Phase, engage this Contender to flip.",
      phase: "primary",
      oncePerTurn: true,
      oncePerTurnKey: "shadowlight-engage-flip",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 15 },
      },
      cost: { kind: "engage", target: { type: "self" } },
      effects: [{ type: "flipContender", controller: "friendly" }],
    },
  ],
});
