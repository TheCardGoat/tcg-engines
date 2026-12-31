import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/wristcuff-injectors.generated.ts";
import { goAgain, bladeBreak } from "../shared/keywords.ts";

export const wristcuffInjectors = defineCard(
  fabCardIdentitiesByCanonicalId["KPgNCGMNmRMnTtjBbd6qR"],
  {
    keywords: [bladeBreak],
    abilities: {
      nextDisease: {
        kind: "activated",
        abilityType: "action",
        cost: { class: "effect", type: "destroy-self" },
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
          target: { selector: "this-attack" },
          appliesTo: {
            next: {
              typeBox: { supertypes: ["Assassin"], types: ["Action"], subtypes: ["Attack"] },
            },
            events: ["attack"],
          },
        },
        condition: {
          type: "control-object",
          zones: ["hero"],
          filter: { typeBox: { types: ["Hero"] }, moniker: "Mortimer" },
        },
        layerKeywords: [goAgain],
      },
    },
  },
);
