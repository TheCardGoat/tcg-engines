import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/sickening-exhaustion.generated.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const sickeningExhaustion = definePitchFamily(fabPitchFamilies["sickening-exhaustion"], {
  abilities: () => ({
    ifInfected: {
      kind: "resolution",
      effect: {
        type: "conditional",
        condition: infected("defending-hero"),
        then: {
          type: "move-card",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "defending-hero",
            zones: ["arsenal"],
            count: { type: "all" },
          },
          to: { zone: "deck", position: "bottom" },
        },
      },
    },
  }),
});
export const { blue: sickeningExhaustionBlue } = sickeningExhaustion.cards;
