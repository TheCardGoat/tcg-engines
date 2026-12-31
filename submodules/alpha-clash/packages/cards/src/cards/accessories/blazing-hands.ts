import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/blazing-hands.generated.ts";
export const BlazingHands = defineCard(acPrintedCard, {
  attachRestriction: {
    text: "Only a Flare Contender can hold this Weapon.",
    host: { type: "card", cardTypes: ["contender"], nameIncludes: "Flare" },
  },
  abilities: [
    {
      kind: "triggered",
      text: "When attached Contender is dealt clash damage, you may engage this Weapon to deal two damage to target attacker.",
      trigger: { event: "contenderDamaged", combatKind: "clash" },
      observer: { controller: "friendly", cardTypes: ["contender"] },
      condition: { type: "eventCardIsHost" },
      optional: true,
      cost: { kind: "engage", target: { type: "source" } },
      effects: [
        {
          type: "chooseTarget",
          target: { type: "card", cardTypes: ["contender", "clash"], attacking: true },
          effects: [
            {
              type: "dealDamage",
              target: {
                type: "card",
                cardTypes: ["contender", "clash"],
                attacking: true,
                chosen: true,
              },
              amount: 2,
              damageType: "non-clash",
            },
          ],
        },
      ],
    },
  ],
});
