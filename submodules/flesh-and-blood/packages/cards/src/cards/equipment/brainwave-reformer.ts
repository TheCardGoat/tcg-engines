import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/brainwave-reformer.generated.ts";
import { temper } from "../shared/keywords.ts";

export const brainwaveReformer = defineCard(
  fabCardIdentitiesByCanonicalId["hPwGkNDbtGDFQ8p6GTbWM"],
  {
    keywords: [temper],
    abilities: {
      activate: {
        kind: "activated",
        abilityType: "instant",
        cost: { class: "effect", type: "destroy-self" },
        effect: { type: "transform", target: { selector: "controller" }, into: "traverse" },
      },
    },
  },
);
