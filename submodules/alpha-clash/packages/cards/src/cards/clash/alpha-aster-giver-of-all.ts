//
// Alpha Aster, Giver of All (ac-ac1-122) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/alpha-aster-giver-of-all.generated.ts";

export const AlphaAsterGiverOfAll = defineCard(acPrintedCard, {
  keywords: ["irrefutable", "observant", "unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Each player sends all other Clash cards they control from their Clash Zone to Oblivion. Then each player searches their deck for one (Alpha symbol) Clash card and puts it into play. Cards that enter play this way lose all effects and abilities until end of turn. Each player then shuffles their deck.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "card",
            controller: "any",
            cardTypes: ["clash"],
            excludeSelf: true,
            zones: ["clash"],
          },
        },
        {
          type: "tutor",
          controller: "any",
          target: {
            type: "card",
            cardTypes: ["clash"],
            affiliations: ["alpha"],
            zones: ["deck"],
          },
          destination: "clash",
          amount: 1,
          suppressUntilEndOfTurn: true,
          shuffleAfter: true,
        },
      ],
    },
  ],
});
