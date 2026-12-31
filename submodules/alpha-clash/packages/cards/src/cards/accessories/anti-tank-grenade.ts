//
// Anti-Tank Grenade (ac-ac7-029) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { toss, enemyHost, spent } from "../../authoring/grenades.ts";
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/accessories/anti-tank-grenade.generated.ts";

export const AntiTankGrenade = defineCard(acPrintedCard, {
  keywords: ["toss"],
  abilities: [
    toss,
    {
      kind: "triggered",
      text: "When the opposing host attacks, send target Accessory controlled by that player to Oblivion, then send this to Oblivion.",
      condition: enemyHost,
      trigger: { event: "attackDeclared" },
      effects: [
        {
          type: "sendToOblivion",
          target: {
            type: "declared",
            index: 0,
            selector: {
              type: "card",
              zones: ["clash", "accessory"],
              cardTypes: ["accessory"],
              controller: "opponent",
            },
          },
        },
        spent,
      ],
    },
  ],
});
