import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/plague-mask.generated.ts";
import { bladeBreak } from "../shared/keywords.ts";

export const plagueMask = defineCard(fabCardIdentitiesByCanonicalId["bqDLrQHcfLRzhJG7HRknh"], {
  keywords: [bladeBreak],
  abilities: {
    immunity: {
      kind: "activated",
      abilityType: "instant",
      cost: { class: "effect", type: "destroy-self" },
      effect: {
        type: "rule-modification",
        mode: "restrict",
        action: "create",
        targetPlayer: "controller",
        filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
        duration: "this-turn",
      },
    },
  },
});
