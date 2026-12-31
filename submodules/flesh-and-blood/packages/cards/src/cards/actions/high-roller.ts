import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/high-roller.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const highRoller = definePitchFamily(fabPitchFamilies["high-roller"], {
  parameters: pitchMap({ red: "roll-4-or-higher", yellow: "roll-5-or-higher", blue: "roll-6" }),
  keywords: [goAgain],
  abilities: (rollEvent) => ({
    intimidate: {
      kind: "resolution",
      effect: {
        type: "conditional",
        condition: { type: "performed-this-turn", event: rollEvent, player: "controller" },
        then: { type: "repeat", effect: { type: "intimidate", target: "opponent" }, times: 2 },
        else: { type: "intimidate", target: "opponent" },
      },
      label: { name: "intimidate" },
    },
  }),
});

export const {
  red: highRollerRed,
  yellow: highRollerYellow,
  blue: highRollerBlue,
} = highRoller.cards;
