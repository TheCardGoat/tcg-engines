import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/back-alley-bloodbank.generated.ts";
import { backAlley } from "../../authoring/disease-patterns.ts";

export const backAlleyBloodbank = definePitchFamily(fabPitchFamilies["back-alley-bloodbank"], {
  abilities: () => backAlley("bloodrot-pox"),
});
export const { red: backAlleyBloodbankRed } = backAlleyBloodbank.cards;
