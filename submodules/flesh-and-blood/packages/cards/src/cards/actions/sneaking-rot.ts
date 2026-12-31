import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/sneaking-rot.generated.ts";

export const sneakingRot = definePitchFamily(fabPitchFamilies["sneaking-rot"], {
  abilities: () => ({
    reactionOnHit: {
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
          comparison: { op: "gte", value: 1 },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "create-token",
          token: "bloodrot-pox",
          controller: "attack-target",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { red: sneakingRotRed } = sneakingRot.cards;
