import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/act-on-intel-whereabouts.generated.ts";
import { intelReaction } from "../../authoring/contract-patterns.ts";
export const actOnIntelWhereabouts = definePitchFamily(
  fabPitchFamilies["act-on-intel-whereabouts"],
  { abilities: () => ({ boostContract: intelReaction("hand") }) },
);
export const { red: actOnIntelWhereaboutsRed } = actOnIntelWhereabouts.cards;
