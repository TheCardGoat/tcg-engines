import { extraPowerWhileAboveBase } from "../../authoring/attack-patterns.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/cut-a-long-story-short.generated.ts";

export const cutALongStoryShort = definePitchFamily(fabPitchFamilies["cut-a-long-story-short"], {
  abilities: () => ({
    ifHasGreaterThanBaseGets1: extraPowerWhileAboveBase,
    ifHas13MoreGetsWhenHitsHeroThey: {
      kind: "static",
      staticKind: "continuous",
      condition: {
        type: "attack-power",
        comparison: { op: "gte", value: 13 },
      },
      effect: {
        type: "grant-property",
        property: {
          kind: "ability",
          ability: {
            kind: "static",
            staticKind: "triggered",
            id: "whenHitsHeroTheyDiscardTheirHand",
            text: "",
            trigger: {
              kind: "event",
              event: {
                name: "hit",
                actor: {
                  kind: "player",
                  player: "ability-controller",
                },
                observes: {
                  kind: "source",
                  selector: "attack",
                },
                target: {
                  kind: "hero",
                },
              },
            },
            resolution: {
              kind: "effect",
              effect: {
                type: "discard",
                target: {
                  selector: "object",
                  declared: "at-resolution",
                  player: "attack-target",
                  zones: ["hand"],
                  count: {
                    type: "all",
                  },
                },
              },
            },
          },
        },
        target: {
          selector: "self",
        },
        duration: "permanent",
      },
      label: {
        name: "tower",
      },
    },
  }),
});
export const { yellow: cutALongStoryShortYellow } = cutALongStoryShort.cards;
