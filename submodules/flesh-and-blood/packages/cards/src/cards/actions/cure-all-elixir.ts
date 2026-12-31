import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/actions/cure-all-elixir.generated.ts";
import { goAgain } from "../shared/keywords.ts";
import { plusPower } from "@tcg/flesh-and-blood-types";

export const cureAllElixir = defineCard(fabCardIdentitiesByCanonicalId["WcRzC9HDdLLRqjHggtqH8"], {
  keywords: [goAgain],
  abilities: {
    buff: plusPower(3, { appliesTo: { next: {}, events: ["attack"] } }),
    remedy: {
      kind: "resolution",
      effect: {
        type: "optional",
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
    },
  },
});
