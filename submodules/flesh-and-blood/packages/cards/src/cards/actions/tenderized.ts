import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/tenderized.generated.ts";

export const tenderized = definePitchFamily(fabPitchFamilies["tenderized"], {
  abilities: () => ({
    clubDamage: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "hit",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "attack" },
          target: { kind: "hero" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "lose-life",
          target: { selector: "attack-target" },
          amount: {
            type: "count",
            what: "damage-taken-from-clubs-this-turn",
            player: "attack-target",
          },
        },
      },
    },
  }),
});
export const { yellow: tenderizedYellow } = tenderized.cards;
