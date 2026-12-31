import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/banger.generated.ts";

export const banger = definePitchFamily(fabPitchFamilies["banger"], {
  abilities: () => ({
    defended: {
      kind: "static",
      staticKind: "while",
      condition: { type: "defended-this-chain-link" },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 6,
        duration: "permanent",
        target: { selector: "self" },
      },
    },
    discardForSilver: {
      kind: "activated",
      abilityType: "instant",
      cost: { class: "effect", type: "discard-self" },
      effect: {
        type: "create-token",
        token: "silver",
        controller: "controller",
        creator: "effect-controller",
      },
      functionalZones: ["hand"],
    },
  }),
});
export const { blue: bangerBlue } = banger.cards;
