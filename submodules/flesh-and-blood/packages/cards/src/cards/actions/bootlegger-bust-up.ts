import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/bootlegger-bust-up.generated.ts";
import { boost } from "../shared/keywords.ts";

export const bootleggerBustUp = definePitchFamily(fabPitchFamilies["bootlegger-bust-up"], {
  keywords: [boost],
  abilities: () => ({
    nonMechanologistBonus: {
      kind: "resolution",
      effect: {
        type: "modify-numeric",
        property: "power",
        amount: {
          type: "double",
          operands: [{ type: "reference", binding: "boostNonMechanologistCount", missing: "zero" }],
        },
        op: "add",
        duration: "this-chain-link",
        target: { selector: "self" },
      },
    },
  }),
});
export const {
  red: bootleggerBustUpRed,
  yellow: bootleggerBustUpYellow,
  blue: bootleggerBustUpBlue,
} = bootleggerBustUp.cards;
