import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/madness-spiral.generated.ts";
import { boost } from "../shared/keywords.ts";

export const madnessSpiral = definePitchFamily(fabPitchFamilies["madness-spiral"], {
  keywords: [boost],
  abilities: () => ({
    includeOtherDeck: {
      kind: "static",
      staticKind: "continuous",
      effect: {
        type: "replacement",
        replacementKind: "self",
        replaces: {
          name: "banish",
          subject: "self",
          from: "deck",
          filter: { hasStatus: "from-boosting" },
        },
        modification: {
          type: "banish",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "opponent",
            zones: ["deck"],
            position: "top",
            count: 1,
          },
        },
      },
    },
  }),
});
export const { blue: madnessSpiralBlue } = madnessSpiral.cards;
