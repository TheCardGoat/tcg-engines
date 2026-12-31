import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/kickback.generated.ts";
import { boost, stealth } from "../shared/keywords.ts";

export const kickback = definePitchFamily(fabPitchFamilies["kickback"], {
  keywords: [boost, stealth],
});
export const { red: kickbackRed, yellow: kickbackYellow, blue: kickbackBlue } = kickback.cards;
