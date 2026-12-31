import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/demoralize-the-dracai.generated.ts";
import { attackActionFilter } from "@tcg/flesh-and-blood-types";
import { silverContract, banishDeckTop } from "../../authoring/contract-patterns.ts";
export const demoralizeTheDracai = definePitchFamily(fabPitchFamilies["demoralize-the-dracai"], {
  abilities: () => ({
    ...silverContract({
      task: "banish opponents' red cards",
      completeOn: "banish",
      filter: { color: ["red"] },
    }),
    banishOnHit: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "any" },
          observes: {
            kind: "event-object",
            selector: "attack",
            relationship: { kind: "controller", player: "ability-controller" },
            filter: attackActionFilter(),
          },
          target: { kind: "hero" },
        },
      },
      resolution: { kind: "effect", effect: banishDeckTop() },
    },
  }),
});
export const { red: demoralizeTheDracaiRed } = demoralizeTheDracai.cards;
