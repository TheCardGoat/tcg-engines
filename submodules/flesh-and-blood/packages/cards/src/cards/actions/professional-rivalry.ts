import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/professional-rivalry.generated.ts";
import { stealth } from "../shared/keywords.ts";
import { silverContract } from "../../authoring/contract-patterns.ts";
export const professionalRivalry = definePitchFamily(fabPitchFamilies["professional-rivalry"], {
  keywords: [stealth],
  abilities: () => ({
    ...silverContract({
      task: "hit an Assassin hero",
      completeOn: "hit",
      filter: { typeBox: { types: ["Hero"], supertypes: ["Assassin"] } },
    }),
  }),
});
export const { blue: professionalRivalryBlue } = professionalRivalry.cards;
