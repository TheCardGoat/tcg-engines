import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/back-alley-plasmabank.generated.ts";
import { backAlley } from "../../authoring/disease-patterns.ts";

export const backAlleyPlasmabank = definePitchFamily(fabPitchFamilies["back-alley-plasmabank"], {
  abilities: () => backAlley("inertia"),
});
export const { blue: backAlleyPlasmabankBlue } = backAlleyPlasmabank.cards;
