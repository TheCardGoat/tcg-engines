import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clashgrounds/reforged-world.generated.ts";
const allies = {
  type: "card",
  zones: ["clash"],
  controller: "friendly",
  cardTypes: ["clash"],
} as const;
const opponent = { type: "player", controller: "opponent", chosen: true } as const;
const replace = {
  type: "draw",
  controller: "friendly",
  amount: { type: "discardedCount" },
} as const;
export const ReforgedWorld = defineCard(acPrintedCard, {
  deckRestrictions: [{ characterNames: ["Doomcaster"], affiliations: ["harbinger"] }],
  keywords: ["unrivaled"],
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Reveal target opponent's hand, discard all their Clashgrounds or two other cards if none and draw for each discard.",
      trigger: { event: "enterPlay" },
      effects: [
        { type: "revealHand", target: opponent },
        {
          type: "discardHand",
          controller: "opponent",
          target: opponent,
          cardTypes: ["clashground"],
        },
        {
          type: "conditional",
          condition: { type: "discardedCountAtLeast", value: 1 },
          then: [replace],
          otherwise: [
            { type: "discard", controller: "opponent", target: opponent, amount: 2 },
            replace,
          ],
        },
      ],
    },
    {
      kind: "static",
      text: "Friendly Clash cards get +1/+1 and Brutal 1. Prevent non-clash damage to them.",
      statMod: { target: allies, attack: 1, defense: 1 },
      grantKeyword: { target: allies, keyword: "brutal", value: 1 },
      preventDamage: { target: allies, damageType: "non-clash" },
    },
  ],
});
