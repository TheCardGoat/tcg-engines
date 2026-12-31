import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/funded-research.generated.ts";

export const fundedResearch = definePitchFamily(fabPitchFamilies["funded-research"], {
  abilities: () => ({
    beforeFunding: {
      kind: "resolution",
      condition: { type: "performed-this-turn", event: "complete-contract", player: "controller" },
      effect: {
        type: "sequence",
        steps: [
          {
            type: "create-token",
            token: "frailty",
            controller: "opponent",
            creator: "effect-controller",
          },
          {
            type: "create-token",
            token: "inertia",
            controller: "opponent",
            creator: "effect-controller",
          },
          {
            type: "create-token",
            token: "bloodrot-pox",
            controller: "opponent",
            creator: "effect-controller",
          },
        ],
      },
    },
  }),
});
export const { blue: fundedResearchBlue } = fundedResearch.cards;
