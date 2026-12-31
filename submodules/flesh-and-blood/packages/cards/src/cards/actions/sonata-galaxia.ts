import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sonata-galaxia.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const sonataGalaxia = definePitchFamily(fabPitchFamilies["sonata-galaxia"], {
  abilities: () => ({
    costsResourceLessPlayForEachRunechantControl: {
      kind: "static",
      staticKind: "play",
      playEffect: {
        role: "cost-reduction",
        cost: {
          class: "asset",
          type: "resources",
          amount: {
            type: "count",
            what: "cards-in-zone",
            zone: "permanent",
            player: "controller",
            filter: { name: "Runechant" },
          },
        },
      },
    },
    searchDeckForRunebladeAuraWithCostXLessPutIntoArena: {
      kind: "resolution",
      effect: {
        type: "sequence",
        steps: [
          {
            type: "search",
            zones: ["deck"],
            filter: {
              typeBox: {
                supertypes: ["Runeblade"],
                subtypes: ["Aura"],
              },
              cost: {
                op: "lte",
                value: { type: "x" },
              },
            },
            mayFail: true,
            to: {
              zone: "permanent",
            },
          },
          {
            type: "shuffle",
            zone: "deck",
          },
        ],
      },
    },
    goAgainIfXIsTwoOrMore: {
      kind: "resolution",
      condition: {
        type: "compare-amount",
        amount: { type: "x" },
        comparison: { op: "gte", value: 2 },
      },
      effect: {
        type: "grant-property",
        property: { kind: "keyword", keyword: goAgain },
        target: { selector: "self" },
        duration: "this-turn",
      },
    },
  }),
});

export const { red: sonataGalaxiaRed } = sonataGalaxia.cards;
