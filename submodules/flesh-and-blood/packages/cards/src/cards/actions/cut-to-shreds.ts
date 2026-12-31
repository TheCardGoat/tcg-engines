import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/cut-to-shreds.generated.ts";
import { piercing } from "../shared/keywords.ts";

export const cutToShreds = definePitchFamily(fabPitchFamilies["cut-to-shreds"], {
  abilities: () => ({
    tapShears: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "attack",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "optional",
          effect: {
            type: "tap",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "controller",
              zones: ["weapon"],
              count: 1,
              filter: { typeBox: { subtypes: ["Shears"] }, hasStatus: "untapped" },
            },
          },
          then: {
            type: "grant-property",
            property: { kind: "keyword", keyword: piercing(2) },
            duration: "this-chain-link",
            target: { selector: "self" },
          },
        },
      },
    },
  }),
});
export const { red: cutToShredsRed } = cutToShreds.cards;
