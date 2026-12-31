import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/back-alley-bilebank.generated.ts";
import { backAlley } from "../../authoring/disease-patterns.ts";

export const backAlleyBilebank = definePitchFamily(fabPitchFamilies["back-alley-bilebank"], {
  abilities: () => backAlley("exertion"),
});
export const { yellow: backAlleyBilebankYellow } = backAlleyBilebank.cards;
