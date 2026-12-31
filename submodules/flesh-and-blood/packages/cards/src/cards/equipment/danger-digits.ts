import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/danger-digits.generated.ts";

/**
 * ARK005 Danger Digits — Assassin/Ninja Arms d0.
 *
 * Printed:
 *   Attack Reaction - Destroy this: Target dagger you control that isn't on
 *   the active chain link deals 1 damage to the defending hero. If damage is
 *   dealt this way, the dagger has hit. Destroy the dagger.
 *
 * Only an equipped dagger outside the active link is legal. The hit
 * follows positive damage. Destruction does not depend on the hit.
 */
export const dangerDigits = defineCard(fabCardIdentitiesByCanonicalId["kDCzjqmjjMT9hdnJTfRJb"], {
  abilities: {
    attackReactionDestroyTargetDaggerControlIsnTActive: {
      kind: "activated",
      abilityType: "attack-reaction",
      cost: {
        class: "effect",
        type: "destroy-self",
      },
      effect: {
        type: "sequence",
        steps: [
          {
            type: "deal-damage",
            sourceHitsIfDealt: true,
            damageType: "generic",
            amount: 1,
            target: {
              selector: "defending-hero",
            },
            source: {
              selector: "object",
              declared: "on-stack",
              player: "controller",
              zones: ["weapon"],
              filter: {
                hasStatus: "not-on-active-chain-link",
                typeBox: {
                  subtypes: ["Dagger"],
                },
              },
              count: 1,
            },
          },
          {
            type: "destroy",
            target: {
              selector: "binding",
              binding: "it",
            },
          },
        ],
      },
    },
  },
});
