import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/khagan-the-eternal-dragon.generated.ts";

export const KhaganTheEternalDragon = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "Attach up to four differently named Contender Weapons.",
      healthThreshold: 30,
      contenderWeaponLimit: 4,
      distinctContenderWeapons: true,
    },
    ...(["cardPlayed", "attached"] as const).map((event) => ({
      kind: "triggered" as const,
      text: "You may draw for the first Contender Weapon played or attached on your turn.",
      healthThreshold: 30,
      trigger: { event },
      observer: {
        cardTypes: ["accessory"] as const,
        subtypes: ["contender-weapon"] as const,
        controller: "friendly" as const,
      },
      condition: { type: "activeTurn" as const, owner: "friendly" as const },
      oncePerTurn: true,
      oncePerTurnKey: "first-weapon",
      optional: true,
      effects: [{ type: "draw" as const, amount: 1, controller: "friendly" as const }],
    })),
    {
      kind: "activated",
      phase: "primary",
      text: "Engage to play a Contender Weapon from Oblivion for free this turn.",
      condition: {
        type: "contenderHealth",
        controller: "friendly",
        comparison: { operator: "lte", value: 15 },
      },
      oncePerTurn: true,
      cost: { kind: "engage", target: { type: "self" } },
      effects: [
        {
          type: "grantPlayFromOblivion",
          target: {
            type: "card",
            zones: ["oblivion"],
            controller: "friendly",
            cardTypes: ["accessory"],
            subtypes: ["contender-weapon"],
            chosen: true,
          },
          free: true,
        },
      ],
    },
  ],
});
