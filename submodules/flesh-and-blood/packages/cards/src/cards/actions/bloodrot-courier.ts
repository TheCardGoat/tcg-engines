import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/bloodrot-courier.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const bloodrotCourier = definePitchFamily(fabPitchFamilies["bloodrot-courier"], {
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
          token: "bloodrot-pox",
          controller: "each",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { red: bloodrotCourierRed } = bloodrotCourier.cards;
