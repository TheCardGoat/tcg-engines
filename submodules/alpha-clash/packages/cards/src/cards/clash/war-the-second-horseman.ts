//
// War, the Second Horseman (ac-ac2-123) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/war-the-second-horseman.generated.ts";

export const WarTheSecondHorseman = defineCard(acPrintedCard, {
  keywords: ["unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Deal three damage to target Contender or Clash card.",
      trigger: {
        event: "enterPlay",
      },
      effects: [
        {
          type: "dealDamage",
          target: {
            type: "contenderOrClash",
            controller: "any",
            chosen: true,
          },
          amount: 3,
          damageType: "non-clash",
        },
      ],
    },
    {
      kind: "triggered",
      text: "Trigger - Attack: Target defending player may send a Clash card they control to Oblivion. If they don't, deal two damage to that player's Contender.",
      trigger: {
        event: "attackDeclared",
      },
      effects: [
        {
          type: "optionalSendClashThenDamage",
          penalty: 2,
          damageType: "non-clash",
        },
      ],
    },
  ],
});
