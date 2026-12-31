import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/eidetic-endpoint.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const eideticEndpoint = definePitchFamily(fabPitchFamilies["eidetic-endpoint"], {
  keywords: [goAgain],
  abilities: () => ({
    exposeArsenals: {
      kind: "static",
      staticKind: "triggered",
      trigger: {
        kind: "event",
        event: {
          name: "move-zone",
          actor: { kind: "any" },
          observes: { kind: "source", selector: "moved-object" },
          to: "arsenal",
          faceDown: false,
        },
      },
      resolution: {
        kind: "effect",
        effect: {
          type: "turn-face-up",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "any",
            zones: ["arsenal"],
            count: { type: "all" },
            filter: { hasStatus: "face-down" },
          },
        },
      },
    },
  }),
});
export const {
  red: eideticEndpointRed,
  yellow: eideticEndpointYellow,
  blue: eideticEndpointBlue,
} = eideticEndpoint.cards;
