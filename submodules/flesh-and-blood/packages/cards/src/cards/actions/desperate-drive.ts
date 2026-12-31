import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/desperate-drive.generated.ts";
import { stealth, goAgain } from "../shared/keywords.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const desperateDrive = definePitchFamily(fabPitchFamilies["desperate-drive"], {
  keywords: [stealth],
  abilities: () => ({
    infectedBonus: {
      kind: "static",
      staticKind: "while",
      condition: infected("controller"),
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        duration: "permanent",
        target: { selector: "self" },
      },
    },
  }),
});
export const {
  red: desperateDriveRed,
  yellow: desperateDriveYellow,
  blue: desperateDriveBlue,
} = desperateDrive.cards;
