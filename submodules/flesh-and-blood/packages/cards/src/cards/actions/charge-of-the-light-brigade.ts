import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/charge-of-the-light-brigade.generated.ts";

export const chargeOfTheLightBrigade = definePitchFamily(
  fabPitchFamilies["charge-of-the-light-brigade"],
  {
    parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
    keywords: [goAgain],
    abilities: (bonus) => ({
      modifyNumericPower: {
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
              hasStatus: "charged-to-play",
            },
          },
        },
      },
    }),
  },
);

export const {
  red: chargeOfTheLightBrigadeRed,
  yellow: chargeOfTheLightBrigadeYellow,
  blue: chargeOfTheLightBrigadeBlue,
} = chargeOfTheLightBrigade.cards;
