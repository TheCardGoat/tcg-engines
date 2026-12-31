import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/ion-charged.generated.ts";

export const ionCharged = definePitchFamily(fabPitchFamilies["ion-charged"], {
  abilities: () => ({
    powerWhileAttackHasGoAgain: {
      kind: "resolution",
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: {
          type: "conditional",
          condition: {
            type: "has-keyword",
            keyword: "go-again",
            target: { selector: "this-attack" },
          },
          then: 1,
        },
        target: { selector: "this-attack" },
        appliesTo: {
          next: {
            or: [
              { typeBox: { supertypes: ["Lightning"] } },
              { typeBox: { supertypes: ["Elemental"] } },
            ],
          },
          controller: "any",
          events: ["attack"],
          count: { type: "all" },
        },
        duration: "this-turn",
      },
    },
  }),
});

export const { yellow: ionChargedYellow } = ionCharged.cards;
