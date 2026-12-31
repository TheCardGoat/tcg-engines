import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/second-salvos.generated.ts";
import { bladeBreak } from "../shared/keywords.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";

export const secondSalvos = defineCard(fabCardIdentitiesByCanonicalId["tPTJgdwp6QgtKpTbHnKqP"], {
  keywords: [bladeBreak],
  abilities: {
    reequipWithSilver,
    ready: {
      kind: "activated",
      abilityType: "instant",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "untap",
        target: {
          selector: "object",
          declared: "at-resolution",
          player: "controller",
          zones: ["hero"],
          count: 1,
        },
      },
    },
  },
});
