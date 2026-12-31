import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/puredew-panacea.generated.ts";
import { goAgain } from "../shared/keywords.ts";

export const puredewPanacea = defineCard(fabCardIdentitiesByCanonicalId["wFhdQtTRnt9fFk9fmtQtL"], {
  abilities: {
    cure: {
      kind: "activated",
      abilityType: "action",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "if-you-do",
        effect: {
          type: "destroy",
          target: {
            selector: "object",
            declared: "at-resolution",
            player: "controller",
            zones: ["permanent"],
            count: 1,
            filter: { typeBox: { subtypes: ["Disease"] } },
          },
        },
        then: { type: "gain-life", amount: 1, target: { selector: "controller" } },
      },
      layerKeywords: [goAgain],
    },
  },
});
