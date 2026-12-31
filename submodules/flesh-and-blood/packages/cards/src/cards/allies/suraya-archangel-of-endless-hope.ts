import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/allies/suraya-archangel-of-endless-hope.generated.ts";
import { ward } from "../shared/keywords.ts";

export const surayaArchangelOfEndlessHope = defineCard(
  fabCardIdentitiesByCanonicalId["BPBGnPJNMhNq77TfLcr6d"],
  {
    keywords: [ward(4)],
    abilities: {
      healWhenAwakened: {
        kind: "static",
        staticKind: "triggered",
        trigger: {
          kind: "event",
          event: {
            name: "awaken",
            actor: { kind: "any" },
            observes: { kind: "source", selector: "object" },
          },
        },
        resolution: {
          kind: "effect",
          effect: { type: "gain-life", amount: 1, target: { selector: "controller" } },
        },
      },
      attack: {
        kind: "activated",
        limit: { count: 1, per: "turn" },
        abilityType: "attack",
        cost: { class: "asset", type: "resources", amount: 2 },
        effect: { type: "attack-with", target: { selector: "self" } },
      },
    },
  },
);
