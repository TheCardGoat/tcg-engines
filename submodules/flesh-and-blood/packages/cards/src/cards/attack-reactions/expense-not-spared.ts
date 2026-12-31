import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/expense-not-spared.generated.ts";
import { plusPower, attackActionFilter } from "@tcg/flesh-and-blood-types";

export const expenseNotSpared = definePitchFamily(fabPitchFamilies["expense-not-spared"], {
  abilities: () => ({
    paySilver: {
      kind: "static",
      staticKind: "play",
      playEffect: {
        role: "additional-cost",
        cost: {
          class: "effect",
          type: "destroy",
          filter: { name: "Silver", typeBox: { metatypes: ["Token"] } },
          count: 2,
        },
      },
    },
    boost: plusPower(5, {
      duration: "this-chain-link",
      target: {
        selector: "object",
        declared: "on-stack",
        filter: attackActionFilter({
          typeBox: { supertypes: ["Assassin"] },
          hasStatus: "attacking",
        }),
        zones: ["combat-chain"],
        count: 1,
      },
    }),
  }),
});
export const { yellow: expenseNotSparedYellow } = expenseNotSpared.cards;
