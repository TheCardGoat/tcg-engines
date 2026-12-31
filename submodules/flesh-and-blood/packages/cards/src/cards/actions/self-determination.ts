import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/self-determination.generated.ts";

export const selfDetermination = definePitchFamily(fabPitchFamilies["self-determination"], {
  abilities: () => ({
    discardToProtect: {
      kind: "activated",
      abilityType: "instant",
      cost: { class: "effect", type: "discard-self" },
      effect: {
        type: "rule-modification",
        mode: "restrict",
        action: "create",
        subject: { selector: "opponent" },
        targetPlayer: "controller",
        filter: { typeBox: { metatypes: ["Token"] } },
        duration: "this-turn",
      },
    },
  }),
});
export const { blue: selfDeterminationBlue } = selfDetermination.cards;
