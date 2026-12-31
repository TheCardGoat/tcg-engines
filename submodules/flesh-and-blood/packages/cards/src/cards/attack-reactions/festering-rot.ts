import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/festering-rot.generated.ts";
import { afflictOnHit } from "../../authoring/disease-patterns.ts";

export const festeringRot = definePitchFamily(fabPitchFamilies["festering-rot"], {
  abilities: () => ({ grantHitEffect: afflictOnHit(["bloodrot-pox"], "go-again") }),
});
export const { yellow: festeringRotYellow } = festeringRot.cards;
