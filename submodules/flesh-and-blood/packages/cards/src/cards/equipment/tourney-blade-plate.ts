import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/tourney-blade-plate.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const tourneyBladePlate = defineCard(
  fabCardIdentitiesByCanonicalId["KpNLQthKcWJz7dTgq6HcQ"],
  {
    abilities: {
      activate: {
        kind: "activated",
        abilityType: "action",
        cost: { class: "effect", type: "destroy-self" },
        effect: {
          type: "modify-activation-cost",
          amount: 1,
          op: "subtract",
          duration: "this-turn",
          target: { selector: "this-attack" },
          appliesTo: { next: { typeBox: { types: ["Weapon"] } }, count: { type: "all" } },
        },
        layerKeywords: [goAgain],
      },
    },
  },
);
