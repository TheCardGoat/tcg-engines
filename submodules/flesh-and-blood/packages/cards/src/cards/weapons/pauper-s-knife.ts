import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/pauper-s-knife.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const pauperSKnife = defineCard(fabCardIdentitiesByCanonicalId["hmcmdFzjHFTmTwNtDTGTh"], {
  abilities: {
    attack: {
      kind: "activated",
      abilityType: "attack",
      cost: {
        class: "mixed",
        type: "all",
        costs: [
          { class: "asset", type: "resources", amount: 2 },
          { class: "effect", type: "tap-self" },
        ],
      },
      effect: { type: "attack-with", target: { selector: "self" } },
      layerKeywords: [goAgain],
    },
  },
});
