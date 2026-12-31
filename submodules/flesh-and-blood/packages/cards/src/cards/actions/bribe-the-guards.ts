import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/bribe-the-guards.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const bribeTheGuards = definePitchFamily(fabPitchFamilies["bribe-the-guards"], {
  keywords: [stealth],
  abilities: () => ({
    bribe: {
      kind: "activated",
      abilityType: "instant",
      cost: {
        class: "effect",
        type: "destroy",
        filter: { name: "Silver", typeBox: { metatypes: ["Token"] } },
        count: 1,
      },
      effect: {
        type: "modify-numeric",
        property: "defense",
        op: "subtract",
        amount: 1,
        duration: "this-combat-chain",
        target: {
          selector: "object",
          declared: "on-stack",
          zones: ["combat-chain"],
          count: 1,
          filter: { defending: true },
        },
      },
      functionalZones: ["combat-chain"],
      condition: { type: "has-status", status: "attacking" },
    },
  }),
});
export const { blue: bribeTheGuardsBlue } = bribeTheGuards.cards;
