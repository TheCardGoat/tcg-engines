import { goAgain, heave } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/overswing.generated.ts";

export const overswing = definePitchFamily(fabPitchFamilies["overswing"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [goAgain, heave(2)],
  abilities: (bonus) => ({
    modifyNumericPowerThisTurn: {
      kind: "resolution",

      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: bonus,
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: {
          next: {
            typeBox: {
              supertypes: ["Guardian"],
              types: ["Action"],
              subtypes: ["Attack"],
            },
          },
        },
      },
    },
  }),
});

export const { red: overswingRed, yellow: overswingYellow, blue: overswingBlue } = overswing.cards;
