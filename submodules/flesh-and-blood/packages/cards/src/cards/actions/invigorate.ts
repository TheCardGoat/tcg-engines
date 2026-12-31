import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/invigorate.generated.ts";

export const invigorate = definePitchFamily(fabPitchFamilies["invigorate"], {
  parameters: pitchMap({ red: 4, yellow: 3, blue: 2 }),
  keywords: [goAgain],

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
              subtypes: ["Attack"],
            },
            hasStatus: "fused",
          },
        },
      },
    },
  }),
});
export const {
  red: invigorateRed,
  yellow: invigorateYellow,
  blue: invigorateBlue,
} = invigorate.cards;
