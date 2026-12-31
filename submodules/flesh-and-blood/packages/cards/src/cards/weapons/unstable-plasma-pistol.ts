import { defineCard } from "../../authoring/card.ts";
import { fabCardIdentitiesByCanonicalId } from "../../generated/card-identities/weapons/unstable-plasma-pistol.generated.ts";

export const unstablePlasmaPistol = defineCard(
  fabCardIdentitiesByCanonicalId["NMwWqNFbRdFC9hj79nknm"],
  {
    abilities: {
      fire: {
        kind: "activated",
        abilityType: "attack",
        cost: { class: "asset", type: "resources", amount: 2 },
        effect: { type: "attack-with", target: { selector: "self" } },
      },
      opposingBoost: {
        kind: "static",
        staticKind: "continuous",
        effect: {
          type: "modify-numeric",
          property: "power",
          amount: 2,
          op: "add",
          duration: "while-in-arena",
          target: { selector: "self" },
        },
        condition: {
          type: "performed-this-turn",
          event: "banish-opposing-card-from-boost",
          player: "controller",
        },
      },
    },
  },
);
