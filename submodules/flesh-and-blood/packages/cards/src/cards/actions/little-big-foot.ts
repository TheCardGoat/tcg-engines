import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/little-big-foot.generated.ts";

export const littleBigFoot = definePitchFamily(fabPitchFamilies["little-big-foot"], {
  parameters: pitchMap({ red: 6, yellow: 5, blue: 4 }),
  abilities: (amount) => ({
    zoneCountModifyNumericPowerThisTurn: {
      kind: "resolution",
      condition: {
        type: "zone-count",
        zone: "pitch",
        player: "controller",
        filter: {
          cost: {
            op: "gte",
            value: 3,
          },
        },
        comparison: {
          op: "gte",
          value: 2,
        },
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: amount,
        target: {
          selector: "self",
        },
        duration: "this-turn",
      },
    },
  }),
});
export const {
  red: littleBigFootRed,
  yellow: littleBigFootYellow,
  blue: littleBigFootBlue,
} = littleBigFoot.cards;
