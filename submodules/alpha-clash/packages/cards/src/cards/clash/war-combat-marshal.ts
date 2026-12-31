//
// War, Combat Marshal (ac-ac3-127) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-combat-marshal.generated.ts";

export const WarCombatMarshal = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, create one 1/1 red [Harbinger symbol] War Minion Clash token.",
      trigger: {
        event: "defeated",
      },
      condition: { type: "portal", open: true },
      recheckConditionOnResolution: true,
      effects: [
        {
          type: "createTokens",
          token: {
            name: "War Minion",
            cardType: "clash",
            attack: 1,
            defense: 1,
            colors: ["red"],
            affiliation: "harbinger",
          },
          amount: 1,
        },
      ],
    },
  ],
});
