import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/act-on-intel-haunts.generated.ts";
import { intelReaction } from "../../authoring/contract-patterns.ts";
export const actOnIntelHaunts = definePitchFamily(fabPitchFamilies["act-on-intel-haunts"], {
  abilities: () => ({ boostContract: intelReaction("deck") }),
});
export const { blue: actOnIntelHauntsBlue } = actOnIntelHaunts.cards;
