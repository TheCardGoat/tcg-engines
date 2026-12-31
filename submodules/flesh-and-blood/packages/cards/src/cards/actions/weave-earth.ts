import { nextAttackActionLatch } from "@tcg/flesh-and-blood-types";
import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/weave-earth.generated.ts";

export const weaveEarth = definePitchFamily(fabPitchFamilies["weave-earth"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [goAgain],

  abilities: (bonus) => ({
    empowerNextEarthOrElementalAttack: {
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
        appliesTo: nextAttackActionLatch({
          or: [
            {
              typeBox: {
                supertypes: ["Earth"],
              },
            },
            {
              typeBox: {
                supertypes: ["Elemental"],
              },
            },
          ],
        }),
      },
    },
    empowerNextFusedAttack: {
      kind: "resolution",
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 1,
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: nextAttackActionLatch({
          hasStatus: "fused",
          or: [
            {
              typeBox: {
                supertypes: ["Earth"],
              },
            },
            {
              typeBox: {
                supertypes: ["Elemental"],
              },
            },
          ],
        }),
      },
    },
  }),
});
export const {
  red: weaveEarthRed,
  yellow: weaveEarthYellow,
  blue: weaveEarthBlue,
} = weaveEarth.cards;
