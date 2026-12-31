import { crushAbility } from "@tcg/flesh-and-blood-types";
import { extraPowerWhileAboveBase } from "../../authoring/attack-patterns.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/small-problem.generated.ts";

export const smallProblem = definePitchFamily(fabPitchFamilies["small-problem"], {
  abilities: () => ({
    hasPowerGreaterThanBaseGetsNumber1Power: extraPowerWhileAboveBase,
    crushAbility: crushAbility({
      effect: {
        type: "destroy",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "opponent",
          zones: ["permanent"],
          filter: {
            typeBox: {
              subtypes: ["Aura"],
            },
          },
          count: 1,
        },
      },
    }),
  }),
});

export const { yellow: smallProblemYellow } = smallProblem.cards;
