import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/step-overs.generated.ts";
import { goAgain } from "../shared/keywords.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";

export const stepOvers = defineCard(fabCardIdentitiesByCanonicalId["mLnCrrw6qrF8WH8ffQhGq"], {
  abilities: {
    reequipWithSilver,
    stepOver: {
      kind: "activated",
      abilityType: "attack-reaction",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        target: {
          selector: "object",
          declared: "on-stack",
          player: "any",
          zones: ["combat-chain"],
          count: 1,
          filter: {
            typeBox: { supertypes: ["Assassin"], types: ["Action"], subtypes: ["Attack"] },
            hasStatus: "attacking",
          },
        },
        duration: "this-chain-link",
      },
      condition: {
        type: "has-status",
        status: "defending-hero-played-defense-reaction-this-chain-link",
      },
    },
  },
});
