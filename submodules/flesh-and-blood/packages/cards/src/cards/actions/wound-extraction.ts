import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/wound-extraction.generated.ts";

export const woundExtraction = definePitchFamily(fabPitchFamilies["wound-extraction"], {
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
      resolution: {
        kind: "effect",
        effect: {
          type: "choose-and-create-token",
          options: ["frailty", "inertia", "bloodrot-pox"],
          chooser: "controller",
          controller: "attack-target",
        },
      },
    },
  }),
});
export const { red: woundExtractionRed } = woundExtraction.cards;
