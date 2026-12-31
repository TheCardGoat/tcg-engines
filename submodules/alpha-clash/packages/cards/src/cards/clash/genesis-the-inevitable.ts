//
// Genesis, the Inevitable (ac-ac4-157) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/genesis-the-inevitable.generated.ts";

export const GenesisTheInevitable = defineCard(acPrintedCard, {
  keywords: ["undisputed", "unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Put this card into your Resource Zone engaged.",
      trigger: {
        event: "defeated",
      },
      effects: [
        {
          type: "tutor",
          controller: "friendly",
          target: { type: "source" },
          destination: "resource",
          enterEngaged: true,
          amount: 1,
        },
      ],
    },
    {
      kind: "static",
      text: "This card has each ability among all Clash cards in play. (Abilities are Flight, Breakthrough, Exclusive, etc.)",
      shareClashKeywords: true,
    },
  ],
});
