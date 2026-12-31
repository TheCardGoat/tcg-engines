import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/morbid-shears.generated.ts";

export const morbidShears = defineCard(fabCardIdentitiesByCanonicalId["LgRnqFJWJ6hJD7GLkwKBH"], {
  abilities: {
    cutDeck: {
      kind: "activated",
      abilityType: "instant",
      cost: {
        class: "mixed",
        type: "all",
        costs: [
          { class: "asset", type: "resources", amount: 3 },
          { class: "effect", type: "tap-self" },
        ],
      },
      effect: {
        type: "sequence",
        steps: [
          { type: "cut" },
          {
            type: "move-card",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "controller",
              zones: ["deck"],
              position: "top",
              count: 1,
            },
            to: { zone: "graveyard" },
          },
        ],
      },
    },
    firstHit: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "event-object", selector: "attack", relationship: { kind: "any" } },
          target: { kind: "hero", player: "opponent" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "optional",
          effect: { type: "untap", target: { selector: "self" } },
          then: {
            type: "sequence",
            steps: [
              { type: "tap", target: { selector: "self" } },
              {
                type: "destroy",
                target: {
                  selector: "object",
                  declared: "at-resolution",
                  player: "opponent",
                  zones: ["equipment-head", "equipment-chest", "equipment-arms", "equipment-legs"],
                  count: 1,
                  filter: { typeBox: { types: ["Equipment"] } },
                },
              },
            ],
          },
        },
      },
      limit: { count: 1, per: "turn" },
    },
  },
});
