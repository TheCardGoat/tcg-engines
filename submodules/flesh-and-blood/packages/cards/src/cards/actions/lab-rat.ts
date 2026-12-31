import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/lab-rat.generated.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const labRat = definePitchFamily(fabPitchFamilies["lab-rat"], {
  abilities: () => ({
    infectedBonus: {
      kind: "static",
      staticKind: "while",
      condition: infected("defending-hero"),
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 1,
        duration: "permanent",
        target: { selector: "self" },
      },
    },
  }),
});
export const { red: labRatRed, yellow: labRatYellow, blue: labRatBlue } = labRat.cards;
