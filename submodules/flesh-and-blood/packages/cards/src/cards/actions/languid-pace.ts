import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/languid-pace.generated.ts";

export const languidPace = definePitchFamily(fabPitchFamilies["languid-pace"], {
  abilities: () => ({
    attack: {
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
          token: "inertia",
          controller: "each",
          creator: "effect-controller",
        },
      },
    },
    defend: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "defend",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "defender" },
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "create-token",
          token: "inertia",
          controller: "each",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { blue: languidPaceBlue } = languidPace.cards;
