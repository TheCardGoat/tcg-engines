import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/skull-candy.generated.ts";
import { battleworn, goAgain } from "../shared/keywords.ts";

export const skullCandy = definePitchFamily(fabPitchFamilies["skull-candy"], {
  keywords: [battleworn],
  abilities: () => ({
    equip: { kind: "resolution", effect: { type: "equip", target: { selector: "self" } } },
    activate: {
      kind: "activated",
      abilityType: "action",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "discard",
        target: {
          selector: "object",
          declared: "at-resolution",
          playerTarget: { selector: "any-hero" },
          zones: ["hand"],
          count: 1,
        },
      },
      layerKeywords: [goAgain],
    },
  }),
});
export const { blue: skullCandyBlue } = skullCandy.cards;
