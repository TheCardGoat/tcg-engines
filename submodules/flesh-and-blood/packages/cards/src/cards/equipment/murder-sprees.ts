import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/murder-sprees.generated.ts";
import { bladeBreak, goAgain } from "../shared/keywords.ts";

export const murderSprees = defineCard(fabCardIdentitiesByCanonicalId["9RHwKNM7gNJKPHmbpT7Jh"], {
  keywords: [bladeBreak],
  abilities: {
    bonus: {
      kind: "activated",
      abilityType: "action",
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
        policy: { kind: "windowed", duration: "this-turn", matching: "first" },
        resolution: { kind: "effect", effect: { type: "gain-action-points", amount: 1 } },
      },
      layerKeywords: [goAgain],
    },
  },
});
