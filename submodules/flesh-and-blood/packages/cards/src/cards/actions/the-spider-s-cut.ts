import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/the-spider-s-cut.generated.ts";

export const theSpiderSCut = definePitchFamily(fabPitchFamilies["the-spider-s-cut"], {
  abilities: () => ({
    paySilver: {
      kind: "static",
      staticKind: "play",
      playEffect: {
        role: "additional-cost",
        cost: {
          class: "effect",
          type: "destroy",
          filter: { name: "Silver", typeBox: { metatypes: ["Token"] } },
          count: 1,
        },
      },
    },
    reward: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
          target: { kind: "hero" },
        },
      },
      resolution: {
        kind: "effect",
        effect: { type: "create-token", token: "silver", count: 2, controller: "controller" },
      },
    },
  }),
});
export const {
  red: theSpiderSCutRed,
  yellow: theSpiderSCutYellow,
  blue: theSpiderSCutBlue,
} = theSpiderSCut.cards;
