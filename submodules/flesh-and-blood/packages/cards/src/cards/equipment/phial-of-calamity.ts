import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/phial-of-calamity.generated.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";

export const phialOfCalamity = defineCard(fabCardIdentitiesByCanonicalId["DDf7pH8DcRCBKMjWkmtGg"], {
  abilities: {
    reequipWithSilver,
    coatDagger: {
      kind: "activated",
      abilityType: "attack-reaction",
      cost: {
        class: "mixed",
        type: "all",
        costs: [
          { class: "asset", type: "resources", amount: 1 },
          { class: "effect", type: "destroy-self" },
        ],
      },
      effect: {
        type: "grant-property",
        property: {
          kind: "ability",
          ability: {
            kind: "static",
            id: "onHit",
            text: "",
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
                type: "choose-and-create-token",
                options: ["frailty", "inertia", "bloodrot-pox"],
                chooser: "controller",
                controller: "attack-target",
                creator: "effect-controller",
              },
            },
          },
        },
        duration: "this-turn",
        target: {
          selector: "object",
          declared: "on-stack",
          player: "any",
          zones: ["weapon"],
          count: 1,
          filter: { typeBox: { subtypes: ["Dagger"] } },
        },
      },
    },
  },
});
