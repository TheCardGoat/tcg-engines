import { crushAbility } from "@tcg/flesh-and-blood-types";
import { extraPowerWhileAboveBase } from "../../authoring/attack-patterns.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/wee-wrecking-ball.generated.ts";

export const weeWreckingBall = definePitchFamily(fabPitchFamilies["wee-wrecking-ball"], {
  abilities: () => ({
    hasPowerGreaterThanBaseGetsNumber1Power: extraPowerWhileAboveBase,
    crushAbility: crushAbility({
      effect: {
        type: "destroy",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "opponent",
          zones: ["arsenal"],
          filter: {},
          count: 1,
        },
      },
    }),
  }),
});

export const { yellow: weeWreckingBallYellow } = weeWreckingBall.cards;
