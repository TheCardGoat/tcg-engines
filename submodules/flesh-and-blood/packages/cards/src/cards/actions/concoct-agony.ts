import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/concoct-agony.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const concoctAgony = definePitchFamily(fabPitchFamilies["concoct-agony"], {
  keywords: [stealth],
  abilities: () => ({
    power: {
      kind: "static",
      staticKind: "while",
      condition: {
        type: "compare-amount",
        amount: { type: "count", what: "attack-reactions-this-chain-link" },
        comparison: { op: "gte", value: 3 },
      },
      effect: {
        type: "modify-numeric",
        property: "power",
        op: "add",
        amount: 3,
        duration: "permanent",
        target: { selector: "self" },
      },
    },
    banishArsenal: {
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
          amount: { type: "count", what: "attack-reactions-this-chain-link" },
          comparison: { op: "gte", value: 3 },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "banish",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "attack-target",
            zones: ["arsenal"],
            count: { type: "all" },
          },
        },
      },
    },
  }),
});
export const { yellow: concoctAgonyYellow } = concoctAgony.cards;
