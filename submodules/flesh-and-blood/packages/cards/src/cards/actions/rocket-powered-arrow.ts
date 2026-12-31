import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/rocket-powered-arrow.generated.ts";
import { boost } from "../shared/keywords.ts";

export const rocketPoweredArrow = definePitchFamily(fabPitchFamilies["rocket-powered-arrow"], {
  keywords: [boost],
});
export const {
  red: rocketPoweredArrowRed,
  yellow: rocketPoweredArrowYellow,
  blue: rocketPoweredArrowBlue,
} = rocketPoweredArrow.cards;
