import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/sickening-weakness.generated.ts";
import { infected } from "../../authoring/disease-patterns.ts";

export const sickeningWeakness = definePitchFamily(fabPitchFamilies["sickening-weakness"], {
  abilities: () => ({
    ifInfected: {
      kind: "resolution",
      effect: {
        type: "conditional",
        condition: infected("defending-hero"),
        then: {
          type: "modify-numeric",
          property: "defense",
          op: "subtract",
          amount: 1,
          duration: "this-chain-link",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "any",
            zones: ["combat-chain"],
            count: { type: "all" },
            filter: { defending: true },
          },
        },
      },
    },
  }),
});
export const { blue: sickeningWeaknessBlue } = sickeningWeakness.cards;
