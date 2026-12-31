import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/taipanis-dracai-of-judgement.generated.ts";

export const taipanisDracaiOfJudgement = defineCard(
  fabCardIdentitiesByCanonicalId["FtGCjcNCNGg9MkDMwtKCN"],
  {
    abilities: {
      firstTimeTurnAnotherBecomesTargetSourceDealLethalDamageDiscardRedChooseNewTargetsSource: {
        kind: "static",
        staticKind: "triggered",
        trigger: {
          kind: "event",
          event: {
            kind: "any-of",
            patterns: [
              {
                name: "attack",
                actor: { kind: "any" },
                observes: { kind: "none" },
                lethalDamageTarget: "another-hero",
              },
              {
                name: "play",
                actor: { kind: "any" },
                observes: { kind: "none" },
                lethalDamageTarget: "another-hero",
              },
              {
                name: "activate",
                actor: { kind: "any" },
                observes: { kind: "none" },
                lethalDamageTarget: "another-hero",
              },
              {
                name: "declare-triggered-layer",
                actor: { kind: "any" },
                observes: { kind: "none" },
                lethalDamageTarget: "another-hero",
              },
            ],
          },
        },
        resolution: {
          kind: "effect",
          effect: {
            type: "optional",
            effect: {
              type: "discard",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["hand"],
                filter: {
                  color: ["red"],
                },
                count: 1,
              },
            },
            then: {
              type: "choose-new-targets",
            },
          },
        },
        limit: {
          count: 1,
          per: "turn",
          ordinals: [1],
        },
      },
    },
  },
);
