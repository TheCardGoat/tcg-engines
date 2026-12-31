//
// Impenetrable Armor (ac-ac2-040) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/impenetrable-armor.generated.ts";

export const ImpenetrableArmor = defineCard(acPrintedCard, {
  abilities: [
    // The guard covers its host (self on an attached Weapon resolves to the
    // attached Clash card) and blocks effect-driven moves only.
    {
      kind: "static",
      text: "Attached Clash card can't be sent to Oblivion or returned to your hand by card effects.",
      moveGuard: {
        target: { type: "self" },
        destinations: ["oblivion", "hand"],
        ownerHandOnly: true,
      },
    },
  ],
});
