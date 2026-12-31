//
// Cao Ling, Demon Hunter (ac-ac3-061) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/cao-ling-demon-hunter.generated.ts";

export const CaoLingDemonHunter = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Whenever this card becomes engaged, if it has one or more Weapons attached, it gets +1/+0 until end of turn.",
      trigger: { event: "becomesEngaged" },
      recheckConditionOnResolution: true,
      condition: { type: "hasAttachedWeapon" },
      effects: [
        {
          type: "modifyStats",
          target: { type: "self" },
          attack: 1,
          defense: 0,
          duration: "endOfTurn",
        },
      ],
    },
  ],
});
