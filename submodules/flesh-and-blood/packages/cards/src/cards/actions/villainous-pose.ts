import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/villainous-pose.generated.ts";

export const villainousPose = definePitchFamily(fabPitchFamilies["villainous-pose"], {
  parameters: pitchMap({ red: 4, yellow: 3, blue: 2 }),
  keywords: [goAgain],

  abilities: (bonus) => ({
    empowerNextAttack: {
      kind: "resolution",
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: bonus,
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: {
          next: {},
          events: ["attack"],
        },
      },
      label: {
        name: "the-crowd-boos",
      },
    },
    gainCrowdBoos: {
      kind: "resolution",
      effect: {
        type: "crowd-boos",
        target: "controller",
      },
      label: {
        name: "the-crowd-boos",
      },
    },
  }),
});
export const {
  red: villainousPoseRed,
  yellow: villainousPoseYellow,
  blue: villainousPoseBlue,
} = villainousPose.cards;
