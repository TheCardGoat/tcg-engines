import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/oath-of-oak.generated.ts";

export const oathOfOak = definePitchFamily(fabPitchFamilies["oath-of-oak"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  abilities: (count) => ({
    createTokenEmbodimentOfEarth: {
      kind: "resolution",
      effect: {
        type: "create-token",
        token: "embodiment-of-earth",
        controller: "controller",
        count: count,
      },
    },
  }),
});
export const { red: oathOfOakRed, yellow: oathOfOakYellow, blue: oathOfOakBlue } = oathOfOak.cards;
