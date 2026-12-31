import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/wound-excision.generated.ts";
import { banishDeckTop } from "../../authoring/contract-patterns.ts";
export const woundExcision = definePitchFamily(fabPitchFamilies["wound-excision"], {
  abilities: () => ({
    daggerHit: {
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
          type: "compare-amount",
          amount: {
            type: "count",
            what: "attacks-hit-this-combat-chain",
            filter: { typeBox: { subtypes: ["Dagger"] } },
          },
          comparison: { op: "gte", value: 1 },
        },
      },
      resolution: { kind: "effect", effect: banishDeckTop(2) },
    },
  }),
});
export const { red: woundExcisionRed } = woundExcision.cards;
