import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/windhoof-hero-of-many.generated.ts";

export const WindhoofHeroOfMany = defineCard(acPrintedCard, {
  symbols: ["destroyer"],
  abilities: [
    ...(["cardPlayed", "trapActivated"] as const).map((event) => ({
      kind: "triggered" as const,
      healthThreshold: 25,
      text: "Once per turn, when you play or activate an Arrow, engage to deal three damage to target Clash card.",
      trigger: { event },
      observer: { controller: "friendly" as const, nameIncludes: "Arrow" },
      oncePerTurn: true,
      oncePerTurnKey: "arrow",
      optional: true,
      cost: { kind: "engage" as const, target: { type: "source" as const } },
      effects: [
        {
          type: "dealDamage" as const,
          damageType: "non-clash" as const,
          amount: 3,
          target: {
            type: "card" as const,
            zones: ["clash" as const],
            cardTypes: ["clash" as const],
            chosen: true,
          },
        },
      ],
    })),
    {
      kind: "triggered",
      healthThreshold: 15,
      text: "Challenge. Activate a Victory effect on target card you control. Twice per turn with a Tempered Weapon.",
      trigger: { event: "dealtClashDamageToContender" },
      oncePerTurn: true,
      secondTriggerWhen: { type: "hasAttachedWeapon", counter: "temper" },
      effects: [
        {
          type: "replayVictory",
          target: {
            type: "card",
            zones: ["clash", "accessory", "contender", "clashground"],
            controller: "friendly",
            chosen: true,
            hasVictoryAbility: true,
          },
        },
      ],
    },
  ],
});
