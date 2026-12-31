import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/isenhowl-weathervane.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const isenhowlWeathervane = definePitchFamily(fabPitchFamilies["isenhowl-weathervane"], {
  keywords: [goAgain],
  parameters: pitchMap({ red: 4, yellow: 3, blue: 2 }),
  abilities: (amount) => ({
    delayedTriggerFuseThisTurnCreateTokenFrostbite: {
      kind: "resolution",
      effect: {
        type: "delayed-trigger",
        trigger: {
          kind: "event",
          event: {
            name: "fuse",
            actor: {
              kind: "player",
              player: "ability-controller",
            },
            observes: { kind: "none" },
            fusedSupertype: "Ice",
          },
        },
        policy: {
          kind: "windowed",
          duration: "this-turn",
          matching: "first",
        },
        resolution: {
          kind: "effect",
          effect: {
            type: "create-token",
            token: "frostbite",
            creator: "effect-controller",
            controller: "target-controller",
            target: { selector: "any-hero" },
            count: amount,
          },
        },
      },
    },
  }),
});

export const {
  red: isenhowlWeathervaneRed,
  yellow: isenhowlWeathervaneYellow,
  blue: isenhowlWeathervaneBlue,
} = isenhowlWeathervane.cards;
