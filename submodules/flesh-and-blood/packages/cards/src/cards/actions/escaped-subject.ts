import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/escaped-subject.generated.ts";
import { goAgain } from "../shared/keywords.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const escapedSubject = definePitchFamily(fabPitchFamilies["escaped-subject"], {
  abilities: () => ({
    infectedBonus: {
      kind: "static",
      staticKind: "while",
      condition: infected("defending-hero"),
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
  red: escapedSubjectRed,
  yellow: escapedSubjectYellow,
  blue: escapedSubjectBlue,
} = escapedSubject.cards;
