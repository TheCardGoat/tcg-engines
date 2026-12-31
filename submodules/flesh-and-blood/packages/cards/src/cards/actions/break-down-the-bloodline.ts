import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/break-down-the-bloodline.generated.ts";
import { silverContract, banishDeckTop } from "../../authoring/contract-patterns.ts";
export const breakDownTheBloodline = definePitchFamily(
  fabPitchFamilies["break-down-the-bloodline"],
  {
    abilities: () => ({
      ...silverContract({
        task: "banish opponents' Assassin cards",
        completeOn: "banish",
        filter: { typeBox: { supertypes: ["Assassin"] } },
        requiredHero: { moniker: "Arakni" },
      }),
      banishOnHit: {
        kind: "static",
        staticKind: "triggered",
        trigger: {
          kind: "event-and-state",
          event: {
            name: "hit",
            actor: { kind: "any" },
            observes: { kind: "source", selector: "attack" },
            target: { kind: "hero" },
          },
          state: {
            type: "control-object",
            filter: { moniker: "Arakni", typeBox: { types: ["Hero"] } },
            zones: ["hero"],
          },
        },
        resolution: { kind: "effect", effect: banishDeckTop() },
      },
    }),
  },
);
export const {
  red: breakDownTheBloodlineRed,
  yellow: breakDownTheBloodlineYellow,
  blue: breakDownTheBloodlineBlue,
} = breakDownTheBloodline.cards;
