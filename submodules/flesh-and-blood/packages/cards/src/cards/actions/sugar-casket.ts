import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sugar-casket.generated.ts";
import { battleworn, goAgain } from "../shared/keywords.ts";

export const sugarCasket = definePitchFamily(fabPitchFamilies["sugar-casket"], {
  keywords: [battleworn],
  abilities: () => ({
    equip: { kind: "resolution", effect: { type: "equip", target: { selector: "self" } } },
    activate: {
      kind: "activated",
      abilityType: "action",
      cost: { class: "effect", type: "destroy-self" },
      effect: { type: "gain-resources", amount: 3 },
      layerKeywords: [goAgain],
    },
  }),
});
export const { blue: sugarCasketBlue } = sugarCasket.cards;
