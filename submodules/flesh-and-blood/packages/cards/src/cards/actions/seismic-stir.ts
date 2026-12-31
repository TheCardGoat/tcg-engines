import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/seismic-stir.generated.ts";

export const seismicStir = definePitchFamily(fabPitchFamilies["seismic-stir"], {
  parameters: pitchMap({ red: { count: 3 }, yellow: { count: 2 }, blue: { count: 1 } }),
  keywords: [goAgain],
  abilities: ({ count }) => ({
    resolutionCreateToken: {
      kind: "resolution",
      effect: {
        type: "create-token",
        token: "seismic-surge",
        controller: "controller",
        count,
      },
    },
  }),
});

export const {
  red: seismicStirRed,
  yellow: seismicStirYellow,
  blue: seismicStirBlue,
} = seismicStir.cards;
