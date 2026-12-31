//
// Lord Krung, Ruthless Warlord (ac-ac3-010) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/lord-krung-ruthless-warlord.generated.ts";

export const LordKrungRuthlessWarlord = defineCard(acPrintedCard, {
  keywords: ["necrotic"],
  abilities: [
    {
      kind: "static",
      text: "Other [Discarded symbol] Clash cards you control get +1/+1.",
      statMod: {
        target: {
          type: "card",
          controller: "friendly",
          cardTypes: ["clash"],
          affiliations: ["discarded"],
          excludeSelf: true,
        },
        attack: 1,
        defense: 1,
      },
    },
  ],
});
