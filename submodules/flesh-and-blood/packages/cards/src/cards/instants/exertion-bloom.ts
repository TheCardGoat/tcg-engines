import { definePitchFamily } from "../../authoring/pitch-family.ts";
import { fabPitchFamilies } from "../../generated/card-identities/instants/exertion-bloom.generated.ts";

export const exertionBloom = definePitchFamily(fabPitchFamilies["exertion-bloom"], {
  abilities: () => ({
    discount: {
      kind: "static",
      staticKind: "play",
      condition: { type: "turn-player", who: "self" },
      playEffect: {
        role: "cost-reduction",
        cost: { class: "asset", type: "resources", amount: 3 },
      },
    },
    spread: {
      kind: "resolution",
      effect: {
        type: "create-token",
        token: "exertion",
        controller: "each",
        creator: "effect-controller",
      },
    },
  }),
});
export const { yellow: exertionBloomYellow } = exertionBloom.cards;
