import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/festering-weakness.generated.ts";
import { afflictOnHit } from "../../authoring/disease-patterns.ts";

export const festeringWeakness = definePitchFamily(fabPitchFamilies["festering-weakness"], {
  abilities: () => ({ grantHitEffect: afflictOnHit(["frailty"], "go-again") }),
});
export const { yellow: festeringWeaknessYellow } = festeringWeakness.cards;
