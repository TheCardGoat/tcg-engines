import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/plaguewarden-s-wraps.generated.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";
import { grantOnHitToTargetAttack } from "../../authoring/attack-patterns.ts";
export const plaguewardenSWraps = defineCard(
  fabCardIdentitiesByCanonicalId["qcLGHzDBbRWRCLR8cTmdp"],
  {
    abilities: {
      reequipWithSilver,
      passDisease: {
        kind: "activated",
        abilityType: "attack-reaction",
        cost: { class: "effect", type: "destroy-self" },
        effect: grantOnHitToTargetAttack({
          filter: {
            typeBox: { supertypes: ["Assassin"], types: ["Action"], subtypes: ["Attack"] },
            hasStatus: "attacking",
          },
          effect: {
            type: "give",
            controller: "attack-target",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "controller",
              zones: ["permanent"],
              count: 1,
              filter: { typeBox: { subtypes: ["Disease"] } },
            },
          },
        }),
      },
    },
  },
);
