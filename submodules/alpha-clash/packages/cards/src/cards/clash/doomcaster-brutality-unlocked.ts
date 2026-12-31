import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/doomcaster-brutality-unlocked.generated.ts";

export const DoomcasterBrutalityUnlocked = defineCard(acPrintedCard, {
  keywords: ["brutal"],
  keywordValues: { brutal: 1 },
  abilities: [
    {
      kind: "triggered",
      text: "Trigger - Enter: Distract target opposing Clash card.",
      trigger: { event: "enterPlay" },
      effects: [
        {
          type: "distract",
          target: {
            type: "card",
            zones: ["clash"],
            controller: "opponent",
            cardTypes: ["clash"],
            chosen: true,
          },
        },
      ],
    },
    {
      kind: "activated",
      counter: "attack",
      text: "Counter - Attack: You may ready this on the first opposing attack this turn.",
      condition: {
        type: "attacksDeclaredThisTurn",
        controller: "opponent",
        comparison: { operator: "eq", value: 1 },
      },
      effects: [{ type: "ready", target: { type: "self" } }],
    },
  ],
});
