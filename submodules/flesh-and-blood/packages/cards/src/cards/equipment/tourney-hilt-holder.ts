import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/tourney-hilt-holder.generated.ts";

export const tourneyHiltHolder = defineCard(
  fabCardIdentitiesByCanonicalId["bHnzMfJRmtr9wpQKwhLKg"],
  {
    abilities: {
      activate: {
        kind: "activated",
        abilityType: "attack-reaction",
        cost: { class: "effect", type: "destroy-self" },
        effect: {
          type: "modify-numeric",
          property: "power",
          amount: 1,
          op: "add",
          duration: "this-turn",
          target: { selector: "this-attack" },
          appliesTo: { next: { typeBox: { types: ["Weapon"] } }, count: { type: "all" } },
        },
      },
    },
  },
);
