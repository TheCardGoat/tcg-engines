import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/heroic-pose.generated.ts";

export const heroicPose = definePitchFamily(fabPitchFamilies["heroic-pose"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [goAgain],
  abilities: (bonus) => ({
    modifyNumericPowerThisTurnTheCrowdCheers: {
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
          events: ["attack"],
          next: {},
        },
      },
      label: {
        name: "the-crowd-cheers",
      },
    },
    crowdCheersTheCrowdCheers: {
      kind: "resolution",

      effect: {
        type: "crowd-cheers",
        target: "controller",
      },
      label: {
        name: "the-crowd-cheers",
      },
    },
  }),
});

export const {
  red: heroicPoseRed,
  yellow: heroicPoseYellow,
  blue: heroicPoseBlue,
} = heroicPose.cards;
