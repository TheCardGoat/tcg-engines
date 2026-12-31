//
// War, Battle Tactician (ac-ac2-107) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-battle-tactician.generated.ts";

export const WarBattleTactician = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "If the Portal is open, create one 1/1 red [Harbinger symbol] War Minion Clash token.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "conditional",
          condition: {
            type: "portal",
            open: true,
          },
          then: [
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
    },
  ],
});
