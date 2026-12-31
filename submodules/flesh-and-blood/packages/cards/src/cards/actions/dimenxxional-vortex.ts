import { playFromBanishedForTwoLess } from "../../authoring/banished-patterns.ts";
import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/actions/dimenxxional-vortex.generated.ts";
import { bloodDebt } from "../shared/keywords.ts";

export const dimenxxionalVortex = defineCard(
  fabCardIdentitiesByCanonicalId["JdCmtgpzCdnNWrD7FB7mp"],
  {
    keywords: [bloodDebt],
    abilities: {
      ...playFromBanishedForTwoLess,
      eachHeroBanishesFromTheirArsenal: {
        kind: "resolution",
        effect: {
          type: "for-each",
          target: {
            selector: "each-hero",
          },
          effect: {
            type: "banish",
            target: {
              selector: "object",
              declared: "at-resolution",
              player: "iteration-subject",
              zones: ["arsenal"],
              count: 1,
            },
          },
        },
      },
    },
  },
);
