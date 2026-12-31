import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/viral-sampling.generated.ts";
import { stealth } from "../shared/keywords.ts";
import { silverContract } from "../../authoring/contract-patterns.ts";
export const viralSampling = definePitchFamily(fabPitchFamilies["viral-sampling"], {
  keywords: [stealth],
  abilities: () => ({
    ...silverContract({
      task: "hit an infected opposing hero",
      completeOn: "hit",
      filter: {
        typeBox: { types: ["Hero"] },
        controllerControls: { typeBox: { subtypes: ["Disease"] } },
      },
    }),
  }),
});
export const {
  red: viralSamplingRed,
  yellow: viralSamplingYellow,
  blue: viralSamplingBlue,
} = viralSampling.cards;
