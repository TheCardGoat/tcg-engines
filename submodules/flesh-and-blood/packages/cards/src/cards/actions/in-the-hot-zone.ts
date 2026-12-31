import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/in-the-hot-zone.generated.ts";

export const inTheHotZone = definePitchFamily(fabPitchFamilies["in-the-hot-zone"], {
  abilities: () => ({
    infectAttacker: {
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
          type: "create-token",
          token: "bloodrot-pox",
          controller: "controller",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const {
  red: inTheHotZoneRed,
  yellow: inTheHotZoneYellow,
  blue: inTheHotZoneBlue,
} = inTheHotZone.cards;
