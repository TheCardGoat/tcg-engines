import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/free-of-burdens.generated.ts";

export const freeOfBurdens = definePitchFamily(fabPitchFamilies["free-of-burdens"], {
  abilities: () => ({
    shedAura: {
      kind: "activated",
      abilityType: "instant",
      cost: {
        class: "effect",
        type: "destroy",
        filter: { typeBox: { metatypes: ["Token"], subtypes: ["Aura"] } },
        count: 1,
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 1,
        duration: "this-chain-link",
        target: { selector: "self" },
      },
      limit: { count: 1, per: "turn" },
    },
  }),
});
export const {
  red: freeOfBurdensRed,
  yellow: freeOfBurdensYellow,
  blue: freeOfBurdensBlue,
} = freeOfBurdens.cards;
