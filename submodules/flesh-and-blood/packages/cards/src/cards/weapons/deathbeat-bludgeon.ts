import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/deathbeat-bludgeon.generated.ts";

export const deathbeatBludgeon = defineCard(
  fabCardIdentitiesByCanonicalId["9zNGBHdJFDLQwrfPFnJ7n"],
  {
    abilities: {
      swing: {
        kind: "activated",
        abilityType: "attack",
        cost: {
          class: "mixed",
          type: "all",
          costs: [
            { class: "asset", type: "resources", amount: 2 },
            { class: "effect", type: "tap-self" },
          ],
        },
        effect: { type: "attack-with", target: { selector: "self" } },
      },
      discardBonus: {
        kind: "static",
        staticKind: "continuous",
        effect: {
          type: "modify-numeric",
          property: "power",
          amount: 1,
          op: "add",
          duration: "while-in-arena",
          target: { selector: "self" },
        },
        condition: { type: "performed-this-turn", event: "discard-power-6", player: "controller" },
      },
    },
  },
);
