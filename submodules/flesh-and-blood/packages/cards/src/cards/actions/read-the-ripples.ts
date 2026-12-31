import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/read-the-ripples.generated.ts";

export const readTheRipples = definePitchFamily(fabPitchFamilies["read-the-ripples"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  abilities: (times) => ({
    triggeredEndPhaseSequenceDestroyDraw: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "end-phase",
          actor: {
            kind: "player",
            player: "ability-controller",
          },
          observes: {
            kind: "none",
          },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "sequence",
          steps: [
            {
              type: "destroy",
              target: {
                selector: "self",
              },
            },
            { type: "repeat", times, effect: { type: "opt", count: 1 } },
            {
              type: "draw",
              count: 1,
              player: "controller",
            },
          ],
        },
      },
    },
  }),
});

export const {
  red: readTheRipplesRed,
  yellow: readTheRipplesYellow,
  blue: readTheRipplesBlue,
} = readTheRipples.cards;
