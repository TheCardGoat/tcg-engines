import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/macros/mortimer-s-lab.generated.ts";

export const mortimerSLab = defineCard(fabCardIdentitiesByCanonicalId["jDkMK8ncQnwRBGbRqw7tB"], {
  abilities: {
    firstHit: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
          target: { kind: "hero" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "reveal",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "attack-target",
                zones: ["deck"],
                position: "top",
                count: 1,
              },
              outputBinding: "it",
            },
            {
              type: "conditional",
              condition: { type: "binding-matches", binding: "it", filter: { color: ["red"] } },
              then: {
                type: "create-token",
                token: "bloodrot-pox",
                controller: "attack-target",
                creator: "effect-controller",
              },
            },
            {
              type: "conditional",
              condition: { type: "binding-matches", binding: "it", filter: { color: ["yellow"] } },
              then: {
                type: "create-token",
                token: "exertion",
                controller: "attack-target",
                creator: "effect-controller",
              },
            },
            {
              type: "conditional",
              condition: { type: "binding-matches", binding: "it", filter: { color: ["blue"] } },
              then: {
                type: "create-token",
                token: "inertia",
                controller: "attack-target",
                creator: "effect-controller",
              },
            },
          ],
        },
      },
      limit: { count: 1, per: "turn", ordinals: [1] },
    },
  },
});
