import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-the-redeemer.generated.ts";

export const DeathTheRedeemer = defineCard(acPrintedCard, {
  deckRestrictions: [{ symbols: ["sentinel"] }],
  abilities: [
    {
      kind: "static",
      text: "Your other Death Clash cards have Necrotic.",
      grantKeyword: {
        target: {
          type: "card",
          zones: ["clash"],
          cardTypes: ["clash"],
          controller: "friendly",
          characterName: "Death",
          excludeSelf: true,
        },
        keyword: "necrotic",
      },
    },
  ],
});
