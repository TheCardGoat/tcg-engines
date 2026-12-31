import { definePitchFamily } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/forked-lightning.generated.ts";

export const forkedLightning = definePitchFamily(fabPitchFamilies["forked-lightning"], {
  abilities: () => ({
    deal2ArcaneDamageTwoTargetHeroesMayTarget: {
      kind: "resolution",
      effect: {
        type: "deal-damage",
        damageType: "arcane",
        amount: 2,
        target: { selector: "any-hero" },
        additionalTargets: [{ selector: "any-hero" }],
      },
    },
  }),
});
export const { red: forkedLightningRed } = forkedLightning.cards;
