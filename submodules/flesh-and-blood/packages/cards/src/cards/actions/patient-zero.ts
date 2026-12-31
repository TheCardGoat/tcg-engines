import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/patient-zero.generated.ts";
import { stealth } from "../shared/keywords.ts";

export const patientZero = definePitchFamily(fabPitchFamilies["patient-zero"], {
  keywords: [stealth],
  abilities: () => ({
    infectOnHit: {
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
          type: "give",
          controller: "attack-target",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "controller",
            zones: ["permanent"],
            count: 1,
            filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
          },
        },
      },
    },
  }),
});
export const {
  red: patientZeroRed,
  yellow: patientZeroYellow,
  blue: patientZeroBlue,
} = patientZero.cards;
