import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/feverish-strike.generated.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const feverishStrike = definePitchFamily(fabPitchFamilies["feverish-strike"], {
  abilities: () => ({
    infectedBonus: {
      kind: "static",
      staticKind: "while",
      condition: infected("controller"),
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
export const {
  red: feverishStrikeRed,
  yellow: feverishStrikeYellow,
  blue: feverishStrikeBlue,
} = feverishStrike.cards;
