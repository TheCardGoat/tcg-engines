import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/tokens/exertion.generated.ts";

export const exertion = defineCard(fabCardIdentitiesByCanonicalId["zGqKCptTKgPgqtgWBJGDw"], {
  abilities: {
    loseLifeFromHand: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "play",
          actor: { kind: "player", player: "ability-controller" },
          observes: {
            kind: "event-object",
            selector: "played-card",
            relationship: { kind: "any" },
          },
          from: ["hand"],
        },
      },
      resolution: {
        kind: "effect",
        effect: { type: "lose-life", amount: 1, target: { selector: "controller" } },
      },
    },
    destroyAtEnd: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "end-phase",
          actor: { kind: "player", player: "ability-controller" },
          observes: { kind: "none" },
        },
      },
      resolution: { kind: "effect", effect: { type: "destroy", target: { selector: "self" } } },
    },
  },
});
