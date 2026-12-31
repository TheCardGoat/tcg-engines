import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/incite-resolve.generated.ts";
import { goAgain } from "../shared/keywords.ts";
import { incite } from "../../authoring/arsenal-patterns.ts";

export const inciteResolve = definePitchFamily(fabPitchFamilies["incite-resolve"], {
  keywords: [goAgain],
  abilities: () => ({
    incite: {
      kind: "resolution",
      effect: incite("blue", {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 2,
        duration: "this-turn",
        target: { selector: "this-attack" },
        appliesTo: { next: {}, events: ["attack", "activate"], count: 1 },
      }),
    },
  }),
});
export const { blue: inciteResolveBlue } = inciteResolve.cards;
