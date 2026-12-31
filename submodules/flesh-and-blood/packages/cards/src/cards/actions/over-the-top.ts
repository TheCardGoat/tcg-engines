import { whilePowerExceedsBase } from "@tcg/flesh-and-blood-types";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/over-the-top.generated.ts";
import { overpower } from "../shared/keywords.ts";

export const overTheTop = definePitchFamily(fabPitchFamilies["over-the-top"], {
  abilities: () => ({
    objectNumericComparisonPowerGrantPropertyThisTurn: whilePowerExceedsBase({
      type: "grant-property",
      property: { kind: "keyword", keyword: overpower },
      target: { selector: "self" },
      duration: "permanent",
    }),
  }),
});
export const {
  red: overTheTopRed,
  yellow: overTheTopYellow,
  blue: overTheTopBlue,
} = overTheTop.cards;
