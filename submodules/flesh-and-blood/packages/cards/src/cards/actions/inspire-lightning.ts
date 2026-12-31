import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fusion } from "../shared/keywords.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/inspire-lightning.generated.ts";

export const inspireLightning = definePitchFamily(fabPitchFamilies["inspire-lightning"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [fusion("Lightning")],

  abilities: (damage) => ({
    hasStatusFusedDealDamage: {
      kind: "resolution",
      condition: {
        type: "has-status",
        status: "fused",
      },
      effect: {
        type: "deal-damage",
        damageType: "arcane",
        amount: damage,
        target: {
          selector: "any-hero",
        },
      },
    },
  }),
});
export const {
  red: inspireLightningRed,
  yellow: inspireLightningYellow,
  blue: inspireLightningBlue,
} = inspireLightning.cards;
