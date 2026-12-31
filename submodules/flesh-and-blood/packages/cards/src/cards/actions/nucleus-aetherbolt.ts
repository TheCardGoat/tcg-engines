import { anyDamageTarget } from "../shared/targets.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/nucleus-aetherbolt.generated.ts";

export const nucleusAetherbolt = definePitchFamily(fabPitchFamilies["nucleus-aetherbolt"], {
  abilities: () => ({
    deal3ArcaneDamageAnyTarget: {
      kind: "resolution",
      effect: {
        type: "deal-damage",
        damageType: "arcane",
        amount: 3,
        target: anyDamageTarget,
      },
    },
    dealsDamageTapDeals1ArcaneDamageAnyTarget: {
      kind: "resolution",
      condition: {
        type: "has-status",
        status: "this-dealt-damage",
      },
      effect: {
        type: "optional",
        effect: {
          type: "tap",
          target: {
            selector: "controller",
          },
        },
        then: {
          type: "deal-damage",
          damageType: "arcane",
          amount: 1,
          // Declare both target phrases before resolving the optional tap.
          target: anyDamageTarget,
          source: {
            selector: "controller",
          },
        },
      },
    },
  }),
});

export const { red: nucleusAetherboltRed } = nucleusAetherbolt.cards;
