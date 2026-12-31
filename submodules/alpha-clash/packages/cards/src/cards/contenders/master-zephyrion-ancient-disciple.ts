import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/contenders/master-zephyrion-ancient-disciple.generated.ts";

export const MasterZephyrionAncientDisciple = defineCard(acPrintedCard, {
  symbols: ["savior"],
  abilities: [
    {
      kind: "triggered",
      text: "When dealt clash damage, may engage to engage target Clash card.",
      healthThreshold: 20,
      trigger: { event: "contenderDamaged", combatKind: "clash" },
      cost: { kind: "engage", target: { type: "source" } },
      optional: true,
      effects: [
        {
          type: "engage",
          target: { type: "card", zones: ["clash"], cardTypes: ["clash"], chosen: true },
        },
      ],
    },
    {
      kind: "static",
      text: "While attacking this Contender opponents may not play Clash Buffs.",
      healthThreshold: 10,
      condition: { type: "isAttackTarget" },
      preventOpponentClashBuffs: true,
    },
    {
      kind: "static",
      text: "The first opposing Action on their own turn costs one more.",
      healthThreshold: 10,
      condition: { type: "activeTurn", owner: "opponent" },
      playCostIncrease: {
        target: { type: "card", controller: "opponent", cardTypes: ["action"] },
        amount: 1,
        firstOfType: true,
      },
    },
  ],
});
