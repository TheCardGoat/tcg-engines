import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/pour-the-mold.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const pourTheMold = definePitchFamily(fabPitchFamilies["pour-the-mold"], {
  keywords: [goAgain],
  parameters: pitchMap({ red: 2, yellow: 1, blue: 0 }),
  abilities: (maximumCost) => ({
    moveCard: {
      kind: "resolution",
      effect: {
        type: "move-card",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["hand"],
          filter: {
            and: [
              {
                and: [
                  {
                    typeBox: {
                      supertypes: ["Mechanologist"],
                    },
                  },
                  {
                    typeBox: {
                      subtypes: ["Item"],
                    },
                  },
                ],
              },
              {
                cost: {
                  op: "lte",
                  value: maximumCost,
                },
              },
            ],
          },
          count: 1,
        },
        to: {
          zone: "permanent",
        },
        outputBinding: "it",
      },
    },
    performedThisTurnBoostAddCounterSteam: {
      kind: "resolution",
      condition: { type: "performed-this-turn", event: "boost", player: "controller" },
      effect: {
        type: "add-counter",
        counter: {
          kind: "named",
          name: "steam",
        },
        count: 1,
        target: {
          selector: "binding",
          binding: "it",
        },
      },
    },
  }),
});

export const {
  red: pourTheMoldRed,
  yellow: pourTheMoldYellow,
  blue: pourTheMoldBlue,
} = pourTheMold.cards;
