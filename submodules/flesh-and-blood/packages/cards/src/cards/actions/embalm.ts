import { playFromBanished, playedFromBanished } from "../../authoring/banished-patterns.ts";
import { definePitchFamily } from "../../authoring/pitch-family.ts";

import { fabPitchFamilies } from "../../generated/card-identities/actions/embalm.generated.ts";

import { bloodDebt, goAgain } from "../shared/keywords.ts";

export const embalm = definePitchFamily(fabPitchFamilies["embalm"], {
  keywords: [bloodDebt],
  abilities: () => ({
    ...playFromBanished,
    goAgainFromBanished: {
      kind: "resolution",
      condition: playedFromBanished,
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        target: { selector: "self" },
        duration: "this-turn",
      },
    },
    putAttackActionBloodDebtFromGraveyardBottomDeck: {
      kind: "resolution",
      effect: {
        type: "move-card",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["graveyard"],
          filter: {
            and: [
              {
                typeBox: {
                  subtypes: ["Attack"],
                },
              },
              {
                typeBox: {
                  types: ["Action"],
                },
              },
              {
                hasKeyword: "blood-debt",
              },
            ],
          },
          count: 1,
        },
        to: {
          zone: "deck",
          position: "bottom",
        },
      },
    },
  }),
});
export const { yellow: embalmYellow } = embalm.cards;
