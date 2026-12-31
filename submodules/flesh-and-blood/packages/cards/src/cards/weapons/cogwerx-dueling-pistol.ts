import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/cogwerx-dueling-pistol.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const cogwerxDuelingPistol = defineCard(
  fabCardIdentitiesByCanonicalId["9BBbJhRkJLwkPHPHQwTcK"],
  {
    abilities: {
      fire: {
        kind: "activated",
        abilityType: "attack",
        cost: {
          class: "mixed",
          type: "all",
          costs: [
            { class: "effect", type: "tap-self" },
            {
              class: "effect",
              type: "remove-counters",
              counter: { kind: "named", name: "steam" },
              count: 1,
            },
          ],
        },
        effect: { type: "attack-with", target: { selector: "self" } },
      },
      reload: {
        kind: "activated",
        abilityType: "action",
        cost: {
          class: "mixed",
          type: "all",
          costs: [
            { class: "asset", type: "resources", amount: 1 },
            { class: "effect", type: "tap-self" },
          ],
        },
        effect: {
          type: "conditional",
          condition: {
            type: "has-counter",
            counter: { kind: "named", name: "steam" },
            target: { selector: "self" },
            comparison: { op: "eq", value: 0 },
          },
          then: {
            type: "add-counter",
            target: { selector: "self" },
            counter: { kind: "named", name: "steam" },
            count: 1,
          },
        },
        layerKeywords: [goAgain],
      },
    },
  },
);
