import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/outbreak.generated.ts";
import { afflictOnHit } from "../../authoring/disease-patterns.ts";

export const outbreak = definePitchFamily(fabPitchFamilies["outbreak"], {
  abilities: () => ({
    grantHitEffect: afflictOnHit(["frailty", "inertia", "bloodrot-pox"], "power"),
  }),
});
export const { blue: outbreakBlue } = outbreak.cards;
