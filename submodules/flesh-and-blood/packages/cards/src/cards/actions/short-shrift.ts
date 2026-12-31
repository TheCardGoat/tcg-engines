import { crushAbility } from "@tcg/flesh-and-blood-types";
import { extraPowerWhileAboveBase } from "../../authoring/attack-patterns.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/short-shrift.generated.ts";

export const shortShrift = definePitchFamily(fabPitchFamilies["short-shrift"], {
  abilities: () => ({
    hasPowerGreaterThanBaseGetsNumber1Power: extraPowerWhileAboveBase,
    crushAbility: crushAbility({
      effect: {
        type: "discard",
        target: {
          selector: "attack-target",
        },
      },
    }),
  }),
});

export const { yellow: shortShriftYellow } = shortShrift.cards;
