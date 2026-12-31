import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/winter-s-wail.generated.ts";

export const winterSWail = defineCard(fabCardIdentitiesByCanonicalId["pCdJMzmgBMD8Mt8qhM7nC"], {
  abilities: {
    oncePerTurnActionResourceResourceResourceAttack: {
      kind: "activated",
      limit: {
        count: 1,
        per: "turn",
      },
      abilityType: "attack",
      cost: {
        class: "asset",
        type: "resources",
        amount: 3,
      },
      effect: {
        type: "sequence",
        steps: [
          { type: "attack-with", target: { selector: "self" } },
          {
            type: "conditional",
            condition: {
              type: "binding-numeric",
              binding: "pitched-this-way-ice-card",
              comparison: { op: "eq", value: 1 },
            },
            then: {
              type: "grant-property",
              property: {
                kind: "ability",
                ability: {
                  kind: "static",
                  staticKind: "triggered",
                  id: "hitsCreateFrostbiteToken",
                  text: "",
                  trigger: {
                    kind: "event",
                    event: {
                      name: "hit",
                      actor: {
                        kind: "player",
                        player: "ability-controller",
                      },
                      observes: {
                        kind: "source",
                        selector: "attack",
                      },
                      target: {
                        kind: "hero",
                      },
                    },
                  },
                  resolution: {
                    kind: "effect",
                    effect: {
                      type: "create-token",
                      token: "frostbite",
                      creator: "effect-controller",
                      controller: "attack-target",
                    },
                  },
                },
              },
              target: {
                selector: "self",
              },
              duration: "this-chain-link",
            },
          },
        ],
      },
    },
  },
});
