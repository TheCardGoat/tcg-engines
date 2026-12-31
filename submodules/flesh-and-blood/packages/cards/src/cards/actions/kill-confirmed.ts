import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/kill-confirmed.generated.ts";
import { nameAndReveal } from "../../authoring/contract-patterns.ts";
export const killConfirmed = definePitchFamily(fabPitchFamilies["kill-confirmed"], {
  abilities: () => ({
    nameAndReveal: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
        },
      },
      resolution: { kind: "effect", effect: nameAndReveal("defending-hero") },
    },
  }),
});
export const { red: killConfirmedRed } = killConfirmed.cards;
