import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/bounty-brim.generated.ts";
import { bladeBreak, goAgain } from "../shared/keywords.ts";

export const bountyBrim = defineCard(fabCardIdentitiesByCanonicalId["PhwT9zWcPPDrhbdNmwTjN"], {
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
        policy: { kind: "windowed", duration: "this-turn", matching: "every" },
        resolution: {
          kind: "effect",
          effect: {
            type: "create-token",
            token: "silver",
            controller: "controller",
            creator: "effect-controller",
          },
        },
      },
      layerKeywords: [goAgain],
      condition: {
        type: "control-object",
        zones: ["hero"],
        filter: { typeBox: { types: ["Hero"] }, moniker: "Arakni" },
      },
    },
  },
});
