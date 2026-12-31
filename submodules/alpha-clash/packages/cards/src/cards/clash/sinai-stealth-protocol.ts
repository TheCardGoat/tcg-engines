//
// Sinai, Stealth Protocol (ac-ac7-157) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/sinai-stealth-protocol.generated.ts";

export const SinaiStealthProtocol = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "static",
      text: "This can't attack unless it has a Weapon attached.",
      attackRestriction: {
        target: { type: "self" },
        onlyCardTypes: ["contender", "clash"],
        requiresAttachedWeapon: true,
      },
    },
  ],
});
