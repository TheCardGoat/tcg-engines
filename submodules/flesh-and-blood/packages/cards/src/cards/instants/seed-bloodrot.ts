import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/seed-bloodrot.generated.ts";

export const seedBloodrot = definePitchFamily(fabPitchFamilies["seed-bloodrot"], {
  abilities: () => ({
    infectEachHero: {
      kind: "resolution",
      effect: {
        type: "create-token",
        token: "bloodrot-pox",
        controller: "each",
        creator: "effect-controller",
      },
    },
  }),
});
export const { blue: seedBloodrotBlue } = seedBloodrot.cards;
