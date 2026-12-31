import { attackActionFilter } from "@tcg/flesh-and-blood-types";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/transmogrify.generated.ts";
import { goAgain } from "../shared/keywords.ts";

const abilities = (basePower: number) =>
  ({
    resolutionSequence: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "grant-property",
            property: {
              kind: "supertype",
              value: "Illusionist",
            },
            duration: "this-turn",
            appliesTo: {
              next: attackActionFilter(),
              events: ["play", "attack"],
            },
          },
          {
            type: "modify-numeric",
            property: "power",
            op: "set",
            amount: basePower,
            duration: "this-turn",
            appliesTo: {
              next: attackActionFilter(),
              events: ["play", "attack"],
            },
          },
          {
            type: "grant-property",
            property: {
              kind: "keyword",
              keyword: {
                name: "phantasm",
              },
            },
            duration: "this-turn",
            appliesTo: {
              next: attackActionFilter(),
              events: ["play", "attack"],
            },
          },
        ],
      },
    },
  }) as const;

export const transmogrify = definePitchFamily(fabPitchFamilies["transmogrify"], {
  parameters: pitchMap({ red: 8, yellow: 7, blue: 6 }),
  keywords: [goAgain],
  abilities,
});

export const {
  red: transmogrifyRed,
  yellow: transmogrifyYellow,
  blue: transmogrifyBlue,
} = transmogrify.cards;
