import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/beat-of-savagery.generated.ts";
import { beatChest, goAgain } from "../shared/keywords.ts";

export const beatOfSavagery = definePitchFamily(fabPitchFamilies["beat-of-savagery"], {
  keywords: [beatChest, goAgain],
  abilities: () => ({
    savagery: {
      kind: "resolution",
      effect: {
        type: "conditional",
        condition: { type: "performed-this-turn", event: "beat-chest", player: "controller" },
        then: { type: "gain-resources", amount: 4 },
      },
    },
  }),
});
export const { blue: beatOfSavageryBlue } = beatOfSavagery.cards;
