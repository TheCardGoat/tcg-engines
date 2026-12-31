import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/actions/inertia-courier.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const inertiaCourier = definePitchFamily(fabPitchFamilies["inertia-courier"], {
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
          token: "inertia",
          controller: "each",
          creator: "effect-controller",
        },
      },
    },
  }),
});
export const { blue: inertiaCourierBlue } = inertiaCourier.cards;
