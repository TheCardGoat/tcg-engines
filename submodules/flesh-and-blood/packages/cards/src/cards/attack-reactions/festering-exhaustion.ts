import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/festering-exhaustion.generated.ts";
import { afflictOnHit } from "../../authoring/disease-patterns.ts";

export const festeringExhaustion = definePitchFamily(fabPitchFamilies["festering-exhaustion"], {
  abilities: () => ({ grantHitEffect: afflictOnHit(["inertia"], "go-again") }),
});
export const { yellow: festeringExhaustionYellow } = festeringExhaustion.cards;
