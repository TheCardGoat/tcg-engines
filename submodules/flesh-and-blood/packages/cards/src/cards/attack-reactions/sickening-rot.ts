import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/sickening-rot.generated.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const sickeningRot = definePitchFamily(fabPitchFamilies["sickening-rot"], {
  abilities: () => ({
    ifInfected: {
      kind: "resolution",
      effect: {
        type: "conditional",
        condition: infected("defending-hero"),
        then: {
          type: "unless",
          effect: {
            type: "deal-damage",
            damageType: "generic",
            amount: 2,
            target: { selector: "defending-hero" },
          },
          escape: {
            type: "pay",
            cost: { class: "asset", type: "resources", amount: 3 },
            payer: "defending-hero",
          },
        },
      },
    },
  }),
});
export const { blue: sickeningRotBlue } = sickeningRot.cards;
