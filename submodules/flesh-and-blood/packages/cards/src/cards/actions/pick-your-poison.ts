import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/pick-your-poison.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const pickYourPoison = definePitchFamily(fabPitchFamilies["pick-your-poison"], {
  keywords: [goAgain],
  abilities: () => ({
    twoRemaining: {
      kind: "resolution",
      effect: {
        type: "choose-and-create-token",
        create: "unchosen",
        options: ["frailty", "inertia", "bloodrot-pox"],
        chooser: "opponent",
        controller: "opponent",
        creator: "effect-controller",
      },
    },
  }),
});
export const { yellow: pickYourPoisonYellow } = pickYourPoison.cards;
