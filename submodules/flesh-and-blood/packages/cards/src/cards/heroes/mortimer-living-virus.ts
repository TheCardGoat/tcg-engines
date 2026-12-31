import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/heroes/mortimer-living-virus.generated.ts";

export const mortimerLivingVirus = defineCard(
  fabCardIdentitiesByCanonicalId["gHj77G8cGHTfkD779c9jK"],
  {
    abilities: {
      activate: {
        kind: "activated",
        abilityType: "instant",
        cost: {
          class: "mixed",
          type: "all",
          costs: [
            { class: "asset", type: "resources", amount: 1 },
            { class: "effect", type: "tap-self" },
          ],
        },
        effect: {
          type: "create-token",
          copySource: {
            selector: "object",
            declared: "at-resolution",
            player: "controller",
            zones: ["permanent"],
            count: 1,
            filter: { typeBox: { metatypes: ["Token"], subtypes: ["Disease"] } },
          },
          controller: "opponent",
          creator: "effect-controller",
        },
        condition: { type: "turn-player", who: "self" },
      },
    },
  },
);
