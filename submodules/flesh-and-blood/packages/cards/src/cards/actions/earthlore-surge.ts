import { nextAttackActionLatch } from "@tcg/flesh-and-blood-types";
import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/earthlore-surge.generated.ts";

export const earthloreSurge = definePitchFamily(fabPitchFamilies["earthlore-surge"], {
  parameters: pitchMap({ red: 5, yellow: 4, blue: 3 }),
  keywords: [goAgain],

  abilities: (bonus) => ({
    modifyNumericPower: {
      kind: "resolution",
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: bonus,
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: nextAttackActionLatch(),
      },
    },
  }),
});
export const {
  red: earthloreSurgeRed,
  yellow: earthloreSurgeYellow,
  blue: earthloreSurgeBlue,
} = earthloreSurge.cards;
