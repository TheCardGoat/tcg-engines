import type { SemanticAbilityMap } from "./card.ts";

export const huxleyAbilities = {
  banishedStealth: {
    kind: "static",
    staticKind: "triggered",
    trigger: {
      kind: "event-and-state",
      event: {
        name: "banish",
        actor: { kind: "player", player: "ability-controller" },
        observes: {
          kind: "event-object",
          selector: "moved-object",
          relationship: { kind: "any" },
          bindAs: "it",
          filter: {
            hasStatus: "from-boosting",
            hasKeyword: "stealth",
            typeBox: { types: ["Action"] },
          },
        },
      },
      state: { type: "has-status", status: "untapped" },
    },
    resolution: {
      kind: "effect",
      effect: {
        type: "optional",
        effect: { type: "tap", target: { selector: "self" } },
        then: {
          type: "play-card",
          source: { selector: "binding", binding: "it" },
          duration: "this-turn",
          fromZones: ["banished"],
          asType: "instant",
        },
      },
    },
  },
} satisfies SemanticAbilityMap;
