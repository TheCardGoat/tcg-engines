import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/triple-blind.generated.ts";

export const tripleBlind = definePitchFamily(fabPitchFamilies["triple-blind"], {
  abilities: () => ({
    defenderChooses: {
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
          zones: ["hero"],
          filter: { typeBox: { types: ["Hero"] }, moniker: "Mortimer" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "choose-and-create-token",
          options: ["frailty", "inertia", "bloodrot-pox"],
          chooser: "opponent",
          controller: "attack-target",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const {
  red: tripleBlindRed,
  yellow: tripleBlindYellow,
  blue: tripleBlindBlue,
} = tripleBlind.cards;
