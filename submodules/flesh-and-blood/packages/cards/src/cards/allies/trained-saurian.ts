import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/allies/trained-saurian.generated.ts";

export const trainedSaurian = defineCard(fabCardIdentitiesByCanonicalId["rqRnqqfJFR6QjgnnPcPrH"], {
  abilities: {
    attackHigherLifeHero: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event-and-state",
        event: {
          name: "action-phase-start",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
        },
        state: { type: "life-comparison", player: "self", vs: "opponent", op: "lt" },
      },
      resolution: { kind: "effect", effect: { type: "attack-with", target: { selector: "self" } } },
    },
    hit: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
          target: { kind: "hero" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "destroy",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "opponent",
            zones: ["arsenal"],
            count: 1,
          },
        },
      },
    },
  },
});
