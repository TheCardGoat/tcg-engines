import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/act-on-intel-plans.generated.ts";
import { intelReaction } from "../../authoring/contract-patterns.ts";
export const actOnIntelPlans = definePitchFamily(fabPitchFamilies["act-on-intel-plans"], {
  abilities: () => ({ boostContract: intelReaction("arsenal") }),
});
export const { yellow: actOnIntelPlansYellow } = actOnIntelPlans.cards;
