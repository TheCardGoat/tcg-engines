import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/overcharge.generated.ts";
import { goAgain } from "../shared/keywords.ts";

const abilities = (bonus: number) =>
  ({
    whilePlayedThisModifyNumericPowerPermanent: {
      kind: "static",
      staticKind: "while",
      condition: {
        type: "played-this",
        per: "chain-link",
        filter: {
          typeBox: {
            types: ["Instant"],
          },
        },
        comparison: {
          op: "gte",
          value: 1,
        },
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: bonus,
        target: {
          selector: "self",
        },
        duration: "permanent",
      },
    },
  }) as const;

export const overcharge = definePitchFamily(fabPitchFamilies["overcharge"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [goAgain],
  abilities,
});

export const {
  red: overchargeRed,
  yellow: overchargeYellow,
  blue: overchargeBlue,
} = overcharge.cards;
