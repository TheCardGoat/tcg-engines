import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/defense-reactions/just-my-type.generated.ts";
import { nameAndReveal } from "../../authoring/contract-patterns.ts";
export const justMyType = definePitchFamily(fabPitchFamilies["just-my-type"], {
  abilities: () => ({
    nameAndReveal: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "defend",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "defender" },
        },
      },
      resolution: { kind: "effect", effect: nameAndReveal("attacking-hero") },
    },
  }),
});
export const { red: justMyTypeRed } = justMyType.cards;
