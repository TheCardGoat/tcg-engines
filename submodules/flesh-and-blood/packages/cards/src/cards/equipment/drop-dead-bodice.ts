import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/drop-dead-bodice.generated.ts";
import { arcaneBarrier } from "../shared/keywords.ts";

export const dropDeadBodice = defineCard(fabCardIdentitiesByCanonicalId["GRhPHgPbFbM9NmrwNkDF9"], {
  keywords: [arcaneBarrier(1)],
  abilities: {
    reapZombies: {
      kind: "activated",
      abilityType: "instant",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "delayed-trigger",
        trigger: {
          kind: "event",
          event: {
            name: "put-into-graveyard",
            actor: { kind: "any" },
            observes: {
              kind: "event-object",
              selector: "moved-object",
              relationship: { kind: "zone-owner", player: "ability-controller" },
              filter: { typeBox: { subtypes: ["Zombie"] } },
            },
          },
        },
        policy: { kind: "windowed", duration: "this-turn", matching: "every" },
        resolution: { kind: "effect", effect: { type: "gain-resources", amount: 1 } },
      },
    },
  },
});
