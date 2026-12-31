//
// Ancient Protection (ac-ac1-070) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/actions/ancient-protection.generated.ts";

export const AncientProtection = defineCard(acPrintedCard, {
  effects: [
    {
      type: "sendToOblivion",
      target: {
        type: "card",
        controller: "any",
        cardTypes: ["accessory"],
        // Appendix C permits Accessories in any zone. Resource cards have
        // no card type (408.4); Accessories cannot occupy Contender/Clashground.
        zones: ["clash", "accessory", "hand", "deck", "oblivion", "banished", "standby"],
        chosen: true,
      },
    },
  ],
});
