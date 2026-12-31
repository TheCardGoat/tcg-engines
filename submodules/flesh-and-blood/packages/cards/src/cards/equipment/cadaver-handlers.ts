import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/cadaver-handlers.generated.ts";
import { battleworn } from "../shared/keywords.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const cadaverHandlers = defineCard(fabCardIdentitiesByCanonicalId["RTwrbfJKLNbRqzLJwLJwk"], {
  keywords: [battleworn],
  abilities: {
    reequipWithSilver,
    attackInfected: {
      kind: "activated",
      abilityType: "attack-reaction",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "sequence",
        steps: [
          {
            type: "choose-card",
            target: {
              selector: "object",
              declared: "on-stack",
              player: "any",
              zones: ["combat-chain"],
              count: 1,
              filter: { typeBox: { supertypes: ["Assassin"] }, hasStatus: "attacking" },
            },
            outputBinding: "attack",
          },
          {
            type: "conditional",
            condition: {
              type: "binding-matches",
              binding: "attack",
              filter: { hasStatus: "attacking" },
            },
            then: {
              type: "modify-numeric",
              property: "defense",
              op: "subtract",
              amount: 1,
              duration: "this-chain-link",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "any",
                zones: ["combat-chain"],
                count: { type: "all" },
                filter: { defending: true },
              },
            },
          },
        ],
      },
      condition: infected("defending-hero"),
    },
  },
});
