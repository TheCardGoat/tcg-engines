import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/volatile-fluxor.generated.ts";
import { goAgain } from "../shared/keywords.ts";

const abilities = (bonus: number) =>
  ({
    // The condition can become true after the attack resolves, for example
    // when an instant is played in the reaction step.
    whileInstantPlayedThisChainLink: {
      kind: "static",
      staticKind: "while",
      condition: {
        type: "played-this",
        per: "chain-link",
        filter: {
          typeBox: {
            types: ["Instant"],
          },
        },
        comparison: {
          op: "gte",
          value: 1,
        },
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: bonus,
        target: {
          selector: "self",
        },
        duration: "permanent",
      },
    },
    triggeredEffect: {
      kind: "static",
      staticKind: "triggered",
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
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "create-token",
          token: "lightning-flow",
          controller: "controller",
        },
      },
    },
  }) as const;

export const volatileFluxor = definePitchFamily(fabPitchFamilies["volatile-fluxor"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [goAgain],
  abilities,
});

export const {
  red: volatileFluxorRed,
  yellow: volatileFluxorYellow,
  blue: volatileFluxorBlue,
} = volatileFluxor.cards;
