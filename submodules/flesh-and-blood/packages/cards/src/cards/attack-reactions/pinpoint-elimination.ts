import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/pinpoint-elimination.generated.ts";
import { nameAndReveal } from "../../authoring/contract-patterns.ts";
export const pinpointElimination = definePitchFamily(fabPitchFamilies["pinpoint-elimination"], {
  abilities: () => ({
    nameAndReveal: { kind: "resolution", effect: nameAndReveal("defending-hero") },
  }),
});
export const { blue: pinpointEliminationBlue } = pinpointElimination.cards;
