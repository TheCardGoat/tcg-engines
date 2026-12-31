import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/flash.generated.ts";

export const flash = definePitchFamily(fabPitchFamilies["flash"], {
  parameters: pitchMap({ red: 0, yellow: 1, blue: 2 }),
  keywords: [goAgain],

  abilities: (minimumCost) => ({
    grantProperty: {
      kind: "resolution",
      effect: {
        type: "grant-property",
        property: {
          kind: "keyword",
          keyword: goAgain,
        },
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: {
          next: {
            typeBox: {
              types: ["Action"],
            },
            cost: {
              op: "gte",
              value: minimumCost,
            },
          },
        },
      },
    },
  }),
});
export const { red: flashRed, yellow: flashYellow, blue: flashBlue } = flash.cards;
