import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/scouting-cloak.generated.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";

export const scoutingCloak = defineCard(fabCardIdentitiesByCanonicalId["JTDcPmHQhdNMQCkGQwzW7"], {
  abilities: {
    reequipWithSilver,
    heal: {
      kind: "activated",
      abilityType: "attack-reaction",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "delayed-trigger",
        trigger: {
          kind: "event",
          event: {
            name: "complete-contract",
            actor: { kind: "player", player: "ability-controller" },
            observes: { kind: "none" },
          },
        },
        policy: { kind: "windowed", duration: "this-turn", matching: "every" },
        resolution: {
          kind: "effect",
          effect: { type: "gain-life", amount: 1, target: { selector: "controller" } },
        },
      },
    },
  },
});
