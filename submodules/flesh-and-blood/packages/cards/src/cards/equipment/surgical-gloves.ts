import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/surgical-gloves.generated.ts";
import { arcaneBarrier } from "../shared/keywords.ts";

export const surgicalGloves = defineCard(fabCardIdentitiesByCanonicalId["dJDWqFH9wN9DnTN7BRnp7"], {
  keywords: [arcaneBarrier(1)],
  abilities: {
    cureAndWeaken: {
      kind: "activated",
      abilityType: "instant",
      cost: {
        class: "effect",
        type: "destroy",
        player: "opponent",
        filter: { typeBox: { subtypes: ["Disease"] } },
        count: 1,
      },
      effect: {
        type: "sequence",
        steps: [
          {
            type: "modify-numeric",
            property: "power",
            op: "subtract",
            amount: 1,
            duration: "this-chain-link",
            target: {
              selector: "object",
              declared: "on-stack",
              player: "opponent",
              zones: ["combat-chain"],
              count: 1,
              filter: { hasStatus: "attacking" },
            },
          },
          {
            type: "delayed-trigger",
            trigger: {
              kind: "event",
              event: { name: "end-phase", actor: { kind: "any" }, observes: { kind: "none" } },
            },
            policy: { kind: "windowed", duration: "this-turn", matching: "first" },
            resolution: {
              kind: "effect",
              effect: { type: "destroy", target: { selector: "self" } },
            },
          },
        ],
      },
    },
  },
});
