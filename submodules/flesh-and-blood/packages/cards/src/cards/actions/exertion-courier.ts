import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/exertion-courier.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const exertionCourier = definePitchFamily(fabPitchFamilies["exertion-courier"], {
  keywords: [goAgain],
  abilities: () => ({
    infectBoth: {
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
          type: "create-token",
          token: "exertion",
          controller: "each",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { yellow: exertionCourierYellow } = exertionCourier.cards;
