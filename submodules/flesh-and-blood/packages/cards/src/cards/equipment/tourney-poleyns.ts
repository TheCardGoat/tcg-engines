import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/tourney-poleyns.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const tourneyPoleyns = defineCard(fabCardIdentitiesByCanonicalId["cTpzpMbJnzQfLqNHFF7gz"], {
  abilities: {
    activate: {
      kind: "activated",
      abilityType: "attack-reaction",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        duration: "this-chain-link",
        target: {
          selector: "object",
          declared: "on-stack",
          player: "any",
          zones: ["combat-chain", "weapon"],
          count: 1,
          filter: { typeBox: { types: ["Weapon"] }, hasStatus: "attacking" },
        },
      },
    },
  },
});
