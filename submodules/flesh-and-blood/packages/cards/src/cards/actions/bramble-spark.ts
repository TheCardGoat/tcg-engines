import { nextAttackActionLatch } from "@tcg/flesh-and-blood-types";
import { fusion } from "../shared/keywords.ts";
import { goAgain } from "../shared/keywords.ts";
import { definePitchFamily, pitchMap } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/bramble-spark.generated.ts";

export const brambleSpark = definePitchFamily(fabPitchFamilies["bramble-spark"], {
  parameters: pitchMap({ red: 3, yellow: 2, blue: 1 }),
  keywords: [fusion("Earth"), goAgain],

  abilities: (bonus) => ({
    grantArcaneDamageOnAttack: {
      kind: "resolution",
      effect: {
        type: "grant-property",
        property: {
          kind: "ability",
          ability: {
            kind: "static",
            staticKind: "triggered",
            id: "dealArcaneDamageOnAttack",
            text: "",
            trigger: {
              kind: "event",
              event: {
                name: "attack",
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
                type: "deal-damage",
                damageType: "arcane",
                amount: 1,
                target: {
                  selector: "any-hero",
                },
              },
            },
          },
        },
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: nextAttackActionLatch(),
      },
    },
    increaseNextAttackPowerIfFused: {
      kind: "resolution",
      condition: {
        type: "has-status",
        status: "fused",
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: bonus,
        target: {
          selector: "this-attack",
        },
        duration: "this-turn",
        appliesTo: nextAttackActionLatch(),
      },
    },
  }),
});
export const {
  red: brambleSparkRed,
  yellow: brambleSparkYellow,
  blue: brambleSparkBlue,
} = brambleSpark.cards;
