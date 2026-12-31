import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/smashback-alehorn.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const smashbackAlehorn = definePitchFamily(fabPitchFamilies["smashback-alehorn"], {
  keywords: [goAgain],
  abilities: () => ({
    createAgilityMightToken: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          { type: "create-token", token: "agility", controller: "controller" },
          { type: "create-token", token: "might", controller: "controller" },
        ],
      },
    },
  }),
});

export const { blue: smashbackAlehornBlue } = smashbackAlehorn.cards;
