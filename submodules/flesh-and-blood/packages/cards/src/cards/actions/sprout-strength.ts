import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sprout-strength.generated.ts";

export const sproutStrength = definePitchFamily(fabPitchFamilies["sprout-strength"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [goAgain],

  abilities: (instances) => ({
    empowerNextAttack: {
      kind: "resolution",
      effect: {
        type: "repeat",
        times: instances,
        effect: {
          type: "modify-numeric",
          property: "power",
          op: "add",
          amount: 1,
          target: { selector: "this-attack" },
          duration: "this-turn",
          appliesTo: { next: {}, events: ["attack"] },
        },
      },
    },
  }),
});
export const {
  red: sproutStrengthRed,
  yellow: sproutStrengthYellow,
  blue: sproutStrengthBlue,
} = sproutStrength.cards;
