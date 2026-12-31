import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/seed-inertia.generated.ts";

export const seedInertia = definePitchFamily(fabPitchFamilies["seed-inertia"], {
  abilities: () => ({
    infectEachHero: {
      kind: "resolution",
      effect: {
        type: "create-token",
        token: "inertia",
        controller: "each",
        creator: "effect-controller",
      },
    },
  }),
});
export const { blue: seedInertiaBlue } = seedInertia.cards;
