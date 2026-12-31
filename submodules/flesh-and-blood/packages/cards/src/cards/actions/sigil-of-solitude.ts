import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sigil-of-solitude.generated.ts";
import { ward } from "../shared/keywords.ts";

const abilities = {
  triggeredEffect: {
    kind: "static",
    staticKind: "triggered",
    trigger: {
      kind: "event-and-state",
      event: {
        name: "start-phase",
        actor: {
          kind: "player",
          player: "ability-controller",
        },
        observes: {
          kind: "none",
        },
      },
      state: {
        type: "zone-count",
        zone: "permanent",
        player: "controller",
        filter: {
          typeBox: {
            supertypes: ["Illusionist"],
            subtypes: ["Aura"],
          },
        },
        comparison: {
          op: "gte",
          value: 2,
        },
      },
    },
    resolution: {
      kind: "effect",
      effect: {
        type: "destroy",
        target: {
          selector: "self",
        },
      },
    },
  },
} as const;

export const sigilOfSolitude = definePitchFamily(fabPitchFamilies["sigil-of-solitude"], {
  parameters: pitchMap({ red: 4, yellow: 3, blue: 2 }),
  keywords: pitchMap({ red: [ward(4)], yellow: [ward(3)], blue: [ward(2)] }),
  abilities: () => abilities,
});

export const {
  red: sigilOfSolitudeRed,
  yellow: sigilOfSolitudeYellow,
  blue: sigilOfSolitudeBlue,
} = sigilOfSolitude.cards;
