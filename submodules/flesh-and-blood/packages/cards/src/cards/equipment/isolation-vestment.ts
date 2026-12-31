import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/isolation-vestment.generated.ts";
import { bladeBreak, goAgain } from "../shared/keywords.ts";

export const isolationVestment = defineCard(
  fabCardIdentitiesByCanonicalId["nFdmFmRnTmw96bg8Pr6RG"],
  {
    keywords: [bladeBreak],
    abilities: {
      discount: {
        kind: "activated",
        abilityType: "action",
        cost: { class: "effect", type: "destroy-self" },
        effect: {
          type: "modify-numeric",
          property: "cost",
          op: "subtract",
          amount: 1,
          duration: "this-turn",
          target: { selector: "this-attack" },
          appliesTo: {
            next: {
              typeBox: { supertypes: ["Assassin"], types: ["Action"], subtypes: ["Attack"] },
              hasStatus: "attacking-an-infected-hero",
            },
            events: ["play"],
            count: { type: "all" },
          },
        },
        layerKeywords: [goAgain],
      },
    },
  },
);
