import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/seed-frailty.generated.ts";

export const seedFrailty = definePitchFamily(fabPitchFamilies["seed-frailty"], {
  abilities: () => ({
    infectEachHero: {
      kind: "resolution",
      effect: {
        type: "create-token",
        token: "frailty",
        controller: "each",
        creator: "effect-controller",
      },
    },
  }),
});
export const { blue: seedFrailtyBlue } = seedFrailty.cards;
