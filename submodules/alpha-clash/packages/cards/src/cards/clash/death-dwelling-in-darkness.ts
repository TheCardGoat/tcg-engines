//
// Death, Dwelling in Darkness (ac-ac4-007) — executable specification.
//
// Behavior is hand-authored here; printed data lives in the generated
// record. Edit this file to change how the card plays.
//
import { defineCard } from "../../authoring/card.ts";
import { acPrintedCard } from "../../generated/card-identities/clash/death-dwelling-in-darkness.generated.ts";

export const DeathDwellingInDarkness = defineCard(acPrintedCard, {
  abilities: [
    {
      kind: "triggered",
      text: "Reveal the top card of your deck.\nIf it's a [Death] Clash card, put it into your hand. If it's not, put that card into your Oblivion.",
      trigger: { event: "defeated" },
      effects: [
        {
          type: "revealTop",
          controller: "friendly",
          count: 1,
          pick: {
            target: { type: "card", cardTypes: ["clash"], characterName: "Death" },
            destination: "hand",
          },
          remainder: "oblivion",
        },
      ],
    },
  ],
});
