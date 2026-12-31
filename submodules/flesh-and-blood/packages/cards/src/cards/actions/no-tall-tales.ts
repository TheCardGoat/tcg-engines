import { FAB_PLAYER_OWNED_CARD_ZONES, type FabTarget } from "@tcg/flesh-and-blood-types";
import { extraPowerWhileAboveBase } from "../../authoring/attack-patterns.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/no-tall-tales.generated.ts";
import { goAgain } from "../shared/keywords.ts";

// Cards the hit hero owns, including ones they play after this hit.
const theirCards = {
  selector: "object",
  declared: "at-resolution",
  player: "opponent",
  playerRelation: "owner",
  zones: FAB_PLAYER_OWNED_CARD_ZONES,
  count: { type: "all" },
} satisfies FabTarget;

export const noTallTales = definePitchFamily(fabPitchFamilies["no-tall-tales"], {
  abilities: () => ({
    powerGreaterThanBaseGets1Power: extraPowerWhileAboveBase,
    ability13MorePowerGetsHitsLoseCantGetGoAgainDuringNextActionPhase: {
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
            id: "hitsLoseCantGetGoAgainDuringNextActionPhase",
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
                type: "sequence",
                steps: [
                  {
                    type: "remove-property",
                    property: {
                      kind: "keyword",
                      keyword: goAgain,
                    },
                    target: theirCards,
                    duration: "during-their-next-action-phase",
                  },
                  {
                    type: "rule-modification",
                    mode: "restrict",
                    action: "gain-keyword",
                    keyword: "go-again",
                    subject: theirCards,
                    duration: "during-their-next-action-phase",
                  },
                ],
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

export const { yellow: noTallTalesYellow } = noTallTales.cards;
