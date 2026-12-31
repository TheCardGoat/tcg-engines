import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/figment-of-hope.generated.ts";
import { unlimited } from "../shared/keywords.ts";

export const figmentOfHope = definePitchFamily(fabPitchFamilies["figment-of-hope"], {
  keywords: [unlimited],
});
export const { yellow: figmentOfHopeYellow } = figmentOfHope.cards;
