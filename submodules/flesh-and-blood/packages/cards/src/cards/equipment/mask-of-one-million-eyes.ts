import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/equipment/mask-of-one-million-eyes.generated.ts";
import { reequipWithSilver } from "../../authoring/contract-patterns.ts";

export const maskOfOneMillionEyes = defineCard(
  fabCardIdentitiesByCanonicalId["n8rRMB8CgDjGqzQHW8WGw"],
  {
    abilities: {
      reequipWithSilver,
      cycle: {
        kind: "activated",
        abilityType: "attack-reaction",
        cost: { class: "effect", type: "destroy-self" },
        effect: {
          type: "sequence",
          steps: [
            { type: "draw", player: "controller", count: 1 },
            {
              type: "move-card",
              target: {
                selector: "object",
                declared: "at-resolution",
                player: "controller",
                zones: ["hand"],
                count: 1,
              },
              to: { zone: "deck", position: "bottom" },
            },
          ],
        },
      },
    },
  },
);
