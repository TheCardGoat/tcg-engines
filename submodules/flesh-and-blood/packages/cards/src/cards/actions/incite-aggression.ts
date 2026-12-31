import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/incite-aggression.generated.ts";
import { goAgain } from "../shared/keywords.ts";
import { incite } from "../../authoring/arsenal-patterns.ts";

export const inciteAggression = definePitchFamily(fabPitchFamilies["incite-aggression"], {
  keywords: [goAgain],
  abilities: () => ({
    incite: {
      kind: "resolution",
      effect: incite("red", {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        duration: "this-turn",
        target: { selector: "this-attack" },
        appliesTo: { next: {}, events: ["attack", "activate"], count: 1 },
      }),
    },
  }),
});
export const { red: inciteAggressionRed } = inciteAggression.cards;
