//
// Shadowlight, Darkness Rising (ac-ac2-014) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/shadowlight-darkness-rising.generated.ts";

export const ShadowlightDarknessRising = defineCard(acPrintedCard, {
  alternateCost: {
    text: "You may play this card without paying its resource cost by returning a white [Shadowlight] Clash card from your Clash Zone to your hand.",
    payments: [
      {
        amount: 1,
        destination: "hand",
        target: {
          type: "card",
          controller: "friendly",
          zones: ["clash"],
          cardTypes: ["clash"],
          nameIncludes: "Shadowlight",
          colors: ["white"],
        },
      },
    ],
  },
  abilities: [
    // The initiation validation rejects (Alpha symbol) attackers; other
    // Clash cards may still attack her.
    {
      kind: "static",
      text: "This card can't be attacked by (Alpha symbol) Clash cards.",
      attackGuard: { target: { type: "self" }, restrictAffiliations: ["alpha"] },
    },
  ],
});
