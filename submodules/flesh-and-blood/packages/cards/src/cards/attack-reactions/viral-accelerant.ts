import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/attack-reactions/viral-accelerant.generated.ts";

export const viralAccelerant = definePitchFamily(fabPitchFamilies["viral-accelerant"], {
  abilities: () => ({
    spread: {
      kind: "resolution",
      effect: {
        type: "for-each",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["permanent"],
          count: { type: "all" },
          filter: {
            typeBox: { subtypes: ["Disease"], metatypes: ["Token"] },
            differentNames: true,
          },
        },
        effect: {
          type: "create-token",
          copySource: { selector: "binding", binding: "iteration-subject" },
          controller: "defending-hero",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { blue: viralAccelerantBlue } = viralAccelerant.cards;
